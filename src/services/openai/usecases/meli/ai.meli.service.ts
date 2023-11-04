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
import { IDataPaginator } from '../../../../common/types';
import { AIPriceService } from '../../../../common/utils/ai.utils';
import { exectWithRetry } from '../../../../common/utils/retries.backoff';
import { MarketplaceItemDAO } from '../../../dao/item/item.dao';
import { MarketplaceContextDAO } from '../../../dao/marketplaceContext/marketplaceContext.dao';
import { makeMarketPlaceAnswer } from '../../../prompts/meli/prompts';
import { AIConfigService } from '../../ai.config.service';
import { AIEmbeddingsService } from '../../ai.enbeddings.service';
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
  private readonly embeddingsService: AIEmbeddingsService;
  private readonly openAiModel: string;
  private readonly aiPriceService: AIPriceService;

  constructor(customApiKey: string | null) {
    super(customApiKey);
    this.companyDao = new CompanyDAO();
    this.marketplaceItemDao = new MarketplaceItemDAO();
    this.marketplaceContextDao = new MarketplaceContextDAO();
    this.embeddingsService = new AIEmbeddingsService(customApiKey);
    this.aiPriceService = new AIPriceService();
    this.openAiModel = process.env.MARKETPLACE_AI_DEFAULT_MODEL ?? "gpt-3.5-turbo-instruct"
  }

  public async processQuestion(
    payload: IMarketplaceQuestionWithAction
  ): Promise<IMarketplaceQuestionWithActionResponse> {
    const companyDao = await this.companyDao.getByUuid(payload.companyUuid);
    if (!companyDao) {
      throw new Error('Company not found');
    }
    const item = await this.marketplaceItemDao.findByUuid(payload.itemId);
    if (!item) {
      throw new Error('Item not found');
    }
    const itemDetails = item.detail ?? '';

    const question: string = payload.content;
    const [contextsMoreSimilar, embeddingsPrice] = await this.getSimilarContexts(item, question);
    const contextsDetailsString = contextsMoreSimilar.join('\n');

    const metaInfo = itemDetails?.concat(contextsDetailsString);

    const answer = await exectWithRetry(
      this.makeAnswer.bind(this),
      {
        question,
        item: item,
        company: companyDao,
        metaInfo,
      },
      {
        interval: 1000,
        maxDelay: 60000,
        maxRetriesAttempts: 5,
      }
    );

    answer.tokensPrice += answer.tokensPrice + embeddingsPrice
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

    const response = await this._openai.completions.create({
      model: this.openAiModel,
      prompt: systemPrompt,
      max_tokens: 400,
      temperature: 0.3,
      best_of: 3,
      frequency_penalty: 1,
    });

    const text = response.choices[0].text;
    console.log({ text });
    const parsed = meliParser(text!);
    const {
      response: parsedResponse,
      isSuggestion,
      action,
      reasoning,
    } = parsed;
    const { finalPrice, totalTokens } = this.aiPriceService.calculatePriceToken(
      response.usage?.prompt_tokens! || 0,
      response.usage?.completion_tokens! || 0,
      this.openAiModel,
      this.isCustomKey
    );
    console.log({ reasoning, action, parsedResponse });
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

  private responseFactory(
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

  private async getSimilarContexts(
    item: IMarketplaceItem,
    question: string
  ): Promise<[string[], number]> {
    // paginate through contexts
    let currentRequest: IDataPaginator<IMarketplaceContext>;
    let page: number = 0;
    let contexts: IMarketplaceContext[] = [];
    let tokens: number = 0;

    try {
      do {
        currentRequest = await this.marketplaceContextDao.getContextsByItemUuid(
          item.itemUuid,
          page,
          process.env.MARKETPLACE_CONTEXT_PAGE_LIMIT as unknown as number ?? 10
        );
        const [selectedContexts, tokensUsage] =
          await this.embeddingsService.selectBestContexts({
            contexts: currentRequest.data,
            message: question,
          });
        contexts = contexts.concat(selectedContexts);
        tokens += tokensUsage;
        page++;
      } while (page < currentRequest.totalPages);
    } catch (e) {
      console.error(
        `Error retrieving pages from item contexts. Total contexts retrieved: ${contexts.length}`
      );
    }
    const { finalPrice } = this.aiPriceService.calculatePriceToken(tokens, 0, 'embeddings', this.isCustomKey)
    return [contexts.map(
      (context) => `Q: ${context.question!}. A: ${context.answer}.`
    ), finalPrice];
  }
}
