import { SessionDAO } from '../dao/session/session.dao';
import { Document } from 'mongoose';
import { AICategoryService } from './ai.categories.service';
import {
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
    companyUuid: string,
    currentWaiter: string
  ): Promise<IGeneratedResponse> {
    const actualSession: Document<IAISession> | null | any =
      await this._sessionDAO.getByConversationUuid(conversationUuid);
    if (!!!actualSession) {
      return {
        success: false,
        data: 'null',
        score: 0,
      };
    }
    if (actualSession.currentWaiter !== currentWaiter) {
      return {
        success: false,
        data: 'null',
        score: 0,
        currentWaiterError: true,
      };
    }
    if (!!!actualSession.categoryUuid) {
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
    const newSession: any = await this._sessionDAO.getAndUpdateSession(
      conversationUuid,
      findCategory.categoryUuid
    );
    return this.processResponseWithSession(newSession);
  }

  private async processResponseWithSession(
    session: Document<IAISession> | IAISession | any
  ): Promise<IGeneratedResponse> {
    let assistantQAFactory: any = [];
    let questionFactory: any = [];
    let companyMetadataString: string = '';
    const conversationData: IConversation | null =
      await this._conversationDAO.getByUuid(session.conversationUuid);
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
    const companyName: string = conversationData.company?.name;
    const agentName: string = conversationData.company?.aiAgentName;
    const getLastMessages: IDataPaginator<Document<IMessage>> =
      await this._messageDAO.getLastConversationMessages(
        session.conversationUuid,
        0,
        10
      );
    let generateUserQAndAList: ChatCompletionRequestMessage[] | any =
      getLastMessages.data.reverse().map((i: any) => {
        const role: string = !!i.fromMe ? 'assistant' : 'user';
        const content: string = i.content;
        return {
          role,
          content,
        };
      });
    const userQuestion: string =
      generateUserQAndAList[generateUserQAndAList.length - 1].content;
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
    getQAFromCategory.data.forEach((i: any) => {
      questionFactory = [...questionFactory, ...[i.question]];
    });

    let tempResponse: any = await this.genericRetryMethod<boolean | string[]>(
      {
        availableQuestions: questionFactory,
        contextCuestion: userQuestion,
      },
      this._aiCategoryService.getDataSetQuestions.bind(this._aiCategoryService),
      15000,
      3
    );
    if (Array.isArray(tempResponse) && tempResponse.length === 0) {
      tempResponse = await this.genericRetryMethod<boolean | string[]>(
        {
          availableQuestions: questionFactory,
          contextCuestion: userQuestion,
        },
        this._aiCategoryService.getDataSetQuestions.bind(
          this._aiCategoryService
        ),
        15000,
        3
      );
    }
    if (Array.isArray(tempResponse) && tempResponse.length === 0) {
      tempResponse = await this.genericRetryMethod<boolean | string[]>(
        {
          availableQuestions: questionFactory,
          contextCuestion: userQuestion,
        },
        this._aiCategoryService.getDataSetQuestions.bind(
          this._aiCategoryService
        ),
        15000,
        3
      );
    }
    if (!!!tempResponse) {
      return {
        success: false,
        data: 'sapent',
        score: 0,
      };
    }
    const getCompanyQuestionData: IAIContext[] =
      await this._contextDAO.getCompanyQuestionData(
        session.categoryUuid,
        tempResponse
      );
    getCompanyQuestionData.forEach((i: any) => {
      companyMetadataString = `${companyMetadataString}${i.answer}\n`;
    });
    const finalPrompt: string = `${companyMetadataString}Based on all these information answer the next question: ${userQuestion}. Respect the languaje and avoid writing more than necessary`;
    generateUserQAndAList[generateUserQAndAList.length - 1].content =
      finalPrompt;
    const finalResponse = await this.genericRetryMethod<IContextResponses>(
      {
        companyName,
        agentName,
        userQA: generateUserQAndAList,
      },
      this._aiContextService.getResponse.bind(this._aiContextService),
      15000,
      3
    );
    return {
      success: true,
      data: finalResponse.response,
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
