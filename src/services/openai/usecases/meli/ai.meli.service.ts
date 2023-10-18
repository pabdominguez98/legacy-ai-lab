import { CompanyDAO, ICompany } from '@dupin/dupin-knex';
import {
  AI_MARKETPLACE_ENTRY,
  IAction,
  IReturnPayload,
  MARKETPLACE_ACTION_TYPE,
} from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import {
  IMarketplaceItem,
  type IMarketplaceContext,
  type IMarketplaceQuestion,
} from '@dupin/mongoose';
import _ from 'lodash';
import { calculatePriceToken } from '../../../../common/utils/ai.utils';
import { exectWithRetry } from '../../../../common/utils/retries.backoff';
import { CryptoService } from '../../../crypto/crypto.service';
import { MarketplaceItemDAO } from '../../../dao/item/item.dao';
import { MarketplaceContextDAO } from '../../../dao/marketplaceContext/marketplaceContext.dao';
import { makeMarketPlaceAnswer } from '../../../prompts/meli/prompts';
import { AIConfigService } from '../../ai.config.service';
import { meliParser } from './parser';

export interface IMarketplaceQuestionWithAction extends IMarketplaceQuestion {
  action: IAction;
}

export interface IMarketplaceQuestionWithActionResponse
  extends IMarketplaceQuestionWithAction {
  returnPayload: IReturnPayload;
}

export interface AIMarketplaceResponse {
  response: string | null;
  isSuggestion: boolean;
  success: boolean;
  tokensPrice: number;
  totalTokens: number;
}

export class AIMeliService extends AIConfigService {
  private readonly companyDao: CompanyDAO;
  private readonly marketplaceItemDao: MarketplaceItemDAO;
  private readonly marketplaceContextDao: MarketplaceContextDAO;
  private readonly cryptService: CryptoService;
  constructor() {
    super();
    this.companyDao = new CompanyDAO();
    this.marketplaceItemDao = new MarketplaceItemDAO();
    this.marketplaceContextDao = new MarketplaceContextDAO();
    this.cryptService = new CryptoService();
  }

  public async processQuestion(
    payload: IMarketplaceQuestionWithAction
  ): Promise<IMarketplaceQuestionWithActionResponse> {
    const companyDao = await this.companyDao.getByUuid(payload.companyUuid);
    if (!companyDao) {
      throw new Error('Company not found');
    }
    if (companyDao.openAiPrivateKey && companyDao.openAIKey) {
      this._openai.apiKey = this.cryptService.decrypt(companyDao.openAIKey);
    }
    const itemDao = await this.marketplaceItemDao.findByUuid(payload.itemId);
    if (!itemDao) {
      throw new Error('Item not found');
    }
    const itemDetails = itemDao.detail ?? '';

    const contexts = await this.marketplaceContextDao.getContextsByItemUuid(
      itemDao.itemUuid
    );
    const contextsDetails = contexts.data.map(
      (context: IMarketplaceContext, index: number) => {
        const question: string = context.question as string;
        const answer: string = context.answer as string;
        return `Q${index}: ${question}. A${index}: ${answer}`;
      }
    );

    const contextsDetailsString = contextsDetails.join('\n');
    const metaInfo = itemDetails?.concat(contextsDetailsString);

    // console.log({metaInfo})

    const question: string = payload.content;

    const answer = await exectWithRetry(
      this.makeAnswer.bind(this),
      {
        question,
        item: itemDao,
        company: companyDao,
        metaInfo,
      },
      {
        interval: 1000,
        maxDelay: 60000,
        maxRetriesAttempts: 5,
      }
    );
    return this.responseFactory(payload, answer);
  }

  private async makeAnswer(payload: {
    question: string;
    item: IMarketplaceItem;
    metaInfo: string;
    company: ICompany;
  }): Promise<AIMarketplaceResponse> {
    const companyName: string = payload.company.name as string;
    const agentName: string = payload.company.aiAgentName as string;

    const systemPrompt: string = makeMarketPlaceAnswer(
      agentName,
      companyName,
      payload.item.title!,
      payload.metaInfo,
      payload.question
    );
    console.log({systemPrompt})
    // {
    //   model: payload.company.sessionAiModel || 'gpt-3.5-turbo-16k',
    //   messages: [
    //     { role: 'user', content: systemPrompt },
    //   ],
    // }
    const response = await this._openai.completions.create(
      {
        model: 'gpt-3.5-turbo-instruct',
        prompt: systemPrompt,
        max_tokens: 400,
        temperature: 0.3,
        best_of: 3,
        frequency_penalty: 1
      }
    );

    const text = response.choices[0].text;
    console.log({text})
    const parsed = meliParser(text!);
    const { response: parsedResponse, isSuggestion, action, reasoning } = parsed;
    const { finalPrice, totalTokens } = calculatePriceToken(
      response.usage?.prompt_tokens! || 0,
      response.usage?.completion_tokens! || 0,
      payload.company.sessionAiModel || 'gpt-3.5-turbo-16k'
    );
    console.log({reasoning, action, parsedResponse })
    if (_.isNil(parsedResponse) || _.isEmpty(parsedResponse)) {
      return {
        success: false,
        isSuggestion: false,
        response: null,
        tokensPrice: finalPrice,
        totalTokens: totalTokens,
      };
    }

    return {
      success: true,
      response: parsedResponse!,
      isSuggestion: isSuggestion,
      tokensPrice: finalPrice,
      totalTokens: totalTokens,
    };
  }

  public responseFactory(
    marketplaceQuestionWithAction: IMarketplaceQuestionWithAction,
    aiResponse: AIMarketplaceResponse
  ): IMarketplaceQuestionWithActionResponse {
    return {
      ...marketplaceQuestionWithAction,
      returnPayload: {
        content: aiResponse.response!,
        tokensPrice: aiResponse.tokensPrice,
        totalTokens: aiResponse.totalTokens,
      },
      action: {
        actionType:
          aiResponse.success && !aiResponse.isSuggestion
            ? MARKETPLACE_ACTION_TYPE.MKP_SEND
            : MARKETPLACE_ACTION_TYPE.MKP_DECOUPLE,
        channel: AI_MARKETPLACE_ENTRY.MERCADOLIBRE,
      },
    };
  }
}
