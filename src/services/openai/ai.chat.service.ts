import { SessionDAO } from '../dao/session/session.dao';
import { v4 as uuidv4 } from 'uuid';
import { Document } from 'mongoose';
import { AICategoryService } from './ai.categories.service';
import {
  AISessionStatus,
  IAICategory,
  IAIContext,
  IAISession,
  IMessage,
} from '@dupin/mongoose';
import { IConversation } from '@dupin/dupin-knex';
import {
  IContextResponses,
  IDetermineCategoryResponse,
  IGeneratedResponse,
} from './ai.interfaces';
import { MessageDAO } from '../dao/message/message.dao';
import { IDataPaginator } from '../../common/types';
import { AIContextService } from './ai.context.service';
import { ConversationDAO } from '../dao/conversation/conversation.dao';
import { AIQualityService } from './ai.quality.service';
import { CategoryDAO } from '../dao/category/category.dao';
import { ChatCompletionRequestMessage } from 'openai';
import { ContextDAO } from '../dao/context/context.dao';

export class AIChatService {
  private _sessionDAO: SessionDAO = new SessionDAO();
  private _messageDAO: MessageDAO = new MessageDAO();
  private _categoryDAO: CategoryDAO = new CategoryDAO();
  private _contextDAO: ContextDAO = new ContextDAO();
  private _aiContextService: AIContextService = new AIContextService();
  private _aiCategoryService: AICategoryService = new AICategoryService();
  private _conversationDAO: ConversationDAO = new ConversationDAO();
  private _aiQualityService: AIQualityService = new AIQualityService();
  constructor() {}

  public async generateResponse(
    conversationUuid: string,
    companyUuid: string
  ): Promise<IGeneratedResponse> {
    const actualSession: Document<IAISession> | null =
      await this._sessionDAO.getByConversationUuid(conversationUuid);
    if (!!!actualSession) {
      return await this.processResponseWithoutSession(
        conversationUuid,
        companyUuid
      );
    }
    return await this.processResponseWithSession(actualSession);
  }

  private async processResponseWithoutSession(
    conversationUuid: string,
    companyUuid: string
  ): Promise<IGeneratedResponse> {
    let isWelcomeQualityTest: boolean = true;
    const conversationData: IConversation | null =
      await this._conversationDAO.getByUuid(conversationUuid);
    if (
      !!!conversationData ||
      !!!conversationData.company?.aiAgentName ||
      !!!conversationData.company?.name
    ) {
      return {
        success: false,
        data: 'null',
        score: 0,
      };
    }
    const lastMessages: IDataPaginator<Document<IMessage>> =
      await this._messageDAO.getLastConversationMessages(
        conversationUuid,
        0,
        10
      );
    const lastMessage: Document<IMessage> | any = lastMessages.data[0];
    const isWelcome: IContextResponses = await this.genericRetryMethod(
      {
        message: lastMessage.content,
      },
      this._aiCategoryService.determinateWelcome.bind(this._aiCategoryService),
      15000,
      3
    );
    if (!!isWelcome) {
      isWelcomeQualityTest = await this.genericRetryMethod(
        {
          condition: isWelcome.condition,
          userQuestion: lastMessage.content,
          assistantResponse: isWelcome.response.toString(),
        },
        this._aiQualityService.welcomeQualityTest.bind(this._aiQualityService),
        15000,
        3
      );
    }
    console.log(isWelcomeQualityTest);
    if (!!isWelcome && !!isWelcomeQualityTest) {
      let contextResponse: IContextResponses =
        await this.genericRetryMethod<IContextResponses>(
          {
            agentName: conversationData.company.aiAgentName,
            companyName: conversationData.company.name,
            message: lastMessage.content,
          },
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          15000,
          3
        );
      const qualityApproved: boolean = await this.genericRetryMethod<boolean>(
        {
          condition: contextResponse.condition,
          assistantResponse: contextResponse.response,
        },
        this._aiQualityService.qualityTest.bind(this._aiQualityService),
        15000,
        3
      );
      if (!!!qualityApproved) {
        contextResponse = await this.genericRetryMethod<IContextResponses>(
          {
            agentName: conversationData.company.aiAgentName,
            companyName: conversationData.company.name,
            message: lastMessage.content,
          },
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          15000,
          3
        );
      }
      return {
        success: true,
        data: contextResponse.response,
        score: 10,
      };
    }
    const listCategories: IDataPaginator<Document<IAICategory>> =
      await this._categoryDAO.getCompanyCategories(companyUuid);
    const categoryKeywords: string[] = listCategories.data.map(
      (i: any) => i.keyword
    );
    const category: IDetermineCategoryResponse =
      await this._aiCategoryService.determineCategory({
        categories: categoryKeywords,
        message: lastMessage.content,
      });
    if (!!!category.success) {
      return {
        success: false,
        data: 'sapent',
        score: 0,
      };
    }
    const findCategory: any = listCategories.data.find(
      (i: any) => i.keyword === category.category
    );
    const createSession: IAISession = {
      sessionUuid: uuidv4(),
      categoryUuid: findCategory.categoryUuid,
      conversationUuid,
      status: AISessionStatus.ACTIVE,
    };
    await this._sessionDAO.create(createSession);
    return {
      success: false,
      data: 'sapent',
      score: 0,
    };
  }

  private async processResponseWithSession(
    session: Document<IAISession> | IAISession | any
  ): Promise<IGeneratedResponse> {
    let assistantQAFactory: any = [];
    const getLastMessages: IDataPaginator<Document<IMessage>> =
      await this._messageDAO.getLastConversationMessages(
        session.conversationUuid,
        0,
        10
      );
    const generateUserQAndAList: ChatCompletionRequestMessage[] | any =
      getLastMessages.data.reverse().map((i: any) => {
        const role: string = !!i.fromMe ? 'assistant' : 'user';
        const content: string = !!!i.fromMe ? `${i.content}. (Answer me with the word "FALSE" if the first condition does not match)` : i.content;
        return {
          role,
          content,
        };
      });
    const getQAFromCategory: IDataPaginator<Document<IAIContext>> =
      await this._contextDAO.getQAByCategoryUuid(session.categoryUuid, 0, 10);

    getQAFromCategory.data.forEach((i: any) => {
      assistantQAFactory = [
        ...assistantQAFactory,
        ...[
          { role: 'user', content: i.question },
          { role: 'assistant', content: i.answer },
        ],
      ];
    });
    const contextResponse: IContextResponses =
      await this._aiContextService.getResponse({
        companyName: 'IAAC',
        agentName: 'Wilson',
        companyQA: assistantQAFactory,
        userQA: generateUserQAndAList,
      });
    console.log(contextResponse);
    const qualityTest: any = await this._aiQualityService.responseQualityTest({
      condition: contextResponse.condition,
      userQuestion:
        generateUserQAndAList[generateUserQAndAList.length - 1].content,
      assistantResponse: contextResponse.response,
    });
    console.log(qualityTest);
    if (!!!qualityTest) {
      return {
        success: false,
        data: 'sapent',
        score: 12,
      };
    }
    return {
      success: true,
      data: contextResponse.response,
      score: 10,
    };
  }

  private async genericRetryMethod<T>(
    data: any,
    methodToRetry: (data: any) => Promise<T>,
    timeout: number,
    maxRetries: number
  ): Promise<T> {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await Promise.race([
          methodToRetry(data),
          new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error('Timeout')), timeout)
          ),
        ]);
      } catch (error) {
        console.log(`Attempt ${i + 1} failed. Retrying...`);
      }
    }

    throw new Error('Max retries reached');
  }
}
