import { SessionDAO } from '../dao/session/session.dao';
import { Document } from 'mongoose';
import { AICategoryService } from './ai.categories.service';
import { IAICategory, IAIContext, IAISession, IMessage } from '@dupin/mongoose';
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
import { ChatCompletionRequestMessage } from 'openai';
import { ContextDAO } from '../dao/context/context.dao';
import { CategoryDAO } from '../dao/category/category.dao';
import { MessagesOutService } from '../messages/out.messages.service';
import { PromptService } from '../prompts/prompts.services';

export class AIChatService {
  private _langContent: PromptService = new PromptService();
  private _sessionDAO: SessionDAO = new SessionDAO();
  private _messageDAO: MessageDAO = new MessageDAO();
  private _contextDAO: ContextDAO = new ContextDAO();
  private _categoryDAO: CategoryDAO = new CategoryDAO();
  private _aiContextService: AIContextService = new AIContextService();
  private _aiCategoryService: AICategoryService = new AICategoryService();
  private _conversationDAO: ConversationDAO = new ConversationDAO();
  private _messageOutService: MessagesOutService = new MessagesOutService();
  private CURRENT_WAITER_BLOCK: boolean;
  constructor() {
    this.CURRENT_WAITER_BLOCK =
      process.env.CURRENT_WAITER_BLOCK == 'false' ? false : true;
  }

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
    if (
      actualSession.currentWaiter !== currentWaiter &&
      this.CURRENT_WAITER_BLOCK
    ) {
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
        companyUuid,
        actualSession
      );
    }
    return await this.processResponseWithSession(actualSession);
  }

  private async processResponseWithoutSession(
    conversationUuid: string,
    companyUuid: string,
    session: IAISession
  ): Promise<IGeneratedResponse> {
    let messagesOrdered: string = '';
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
      await this._messageDAO.getLastCustomerConversationMessages(
        conversationUuid,
        0,
        10
      );
    lastMessages.data.reverse().forEach((i: any) => {
      messagesOrdered = `${messagesOrdered}\n${i.content}`;
    });
    if (!!!session.isWelcomed) {
      let contextResponse: IContextResponses =
        await this.genericRetryMethod<IContextResponses>(
          {
            agentName: conversationData.company.aiAgentName,
            companyName: conversationData.company.name,
            message: messagesOrdered,
            language: session.language,
          },
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          15000,
          5
        );
      this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      let determinateWelcome: IContextResponses =
        await this.genericRetryMethod<IContextResponses>(
          {
            message: messagesOrdered,
            language: session.language,
          },
          this._aiCategoryService.determinateWelcome.bind(
            this._aiCategoryService
          ),
          15000,
          5
        );
      console.info('IS GREETING: ', determinateWelcome);
      if (!!determinateWelcome.response) {
        return {
          success: true,
          data: contextResponse.response,
          score: 0,
        };
      }
      console.info('Greeting and question');
      this._messageOutService.processIncomingMessage(
        { ...conversationData, currentWaiter: session.currentWaiter },
        {
          success: true,
          data: contextResponse.response,
          score: 10,
          currentWaiterError: false,
        }
      );
    }
    const listCategories: IDataPaginator<Document<IAICategory>> =
      await this._categoryDAO.getCompanyCategories(companyUuid);
    const categoryKeywords: string[] = listCategories.data.map(
      (i: any) => i.keyword
    );
    let category: IDetermineCategoryResponse =
      await this.genericRetryMethod<IDetermineCategoryResponse>(
        {
          categories: categoryKeywords,
          message: messagesOrdered,
          language: session.language,
        },
        this._aiCategoryService.determineCategory.bind(this._aiCategoryService),
        15000,
        5
      );
    if (!!!category.success || category.category === null) {
      return {
        success: false,
        data: 'No category found',
        score: 0,
      };
    }
    console.info('The category selected is: ', category);

    const findCategory: any = listCategories.data.find(
      (i: any) => i.keyword === category.category
    );
    await this._sessionDAO.update(session.sessionUuid, {
      categoryUuid: findCategory.categoryUuid,
    });
    Object.assign(session, {
      categoryUuid: findCategory.categoryUuid,
    });
    return await this.processResponseWithSession(session);
  }

  private async processResponseWithSession(
    session: Document<IAISession> | IAISession | any
  ): Promise<IGeneratedResponse> {
    let assistantQAFactory: any = [];
    let questionFactory: any = [];
    let companyMetadataString: string = '';
    let conversationDataSet: string = '';
    if (!!!session.categoryUuid) {
      return {
        success: false,
        data: 'Wrong category',
        score: 0,
      };
    }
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
    generateUserQAndAList.forEach((i: any) => {
      conversationDataSet = `${conversationDataSet}${i.role}: ${i.content}\n`;
    });
    console.info(conversationDataSet);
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
        language: session.language,
      },
      this._aiCategoryService.getDataSetQuestions.bind(this._aiCategoryService),
      15000,
      5
    );
    if (Array.isArray(tempResponse) && tempResponse.length === 0) {
      tempResponse = await this.genericRetryMethod<boolean | string[]>(
        {
          availableQuestions: questionFactory,
          contextCuestion: userQuestion,
          language: session.language,
        },
        this._aiCategoryService.getDataSetQuestions.bind(
          this._aiCategoryService
        ),
        15000,
        5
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
        5
      );
    }
    const getCompanyQuestionData: IAIContext[] =
      await this._contextDAO.getCompanyQuestionData(
        session.categoryUuid,
        tempResponse
      );

    const questionsMetaUuids: string[] = getCompanyQuestionData.map(
      (i: any) => i.contextUuid
    );
    const findAndUpdateSessionMetaInfo: IAISession =
      await this._sessionDAO.getAndUpdateMetaInfo(
        session.sessionUuid,
        questionsMetaUuids
      );

    const contextsUuids: string[] =
      findAndUpdateSessionMetaInfo.metaInformation;

    if (!!!tempResponse) {
      if (session.metaInformation.length === 0) {
        return {
          success: false,
          data: 'Non available',
          score: 0,
        };
      }
      const getMoreBasedMetadataAnswers: IAIContext[] =
        await this._contextDAO.getCompanyQuestionDataMetaInfo(contextsUuids);
      getMoreBasedMetadataAnswers.forEach((i: any) => {
        companyMetadataString = `${companyMetadataString}${i.answer}\n`;
      });
      const pseudoPrompt: string = this._langContent
        .getChatPrompts(session.language)
        .pseudoPrompt // pseudo prompt language auto selected
        .replace('{{companyMetadataString}}', companyMetadataString)
        .replace('{{conversationDataSet}}', conversationDataSet);
      const finalResponse = await this.genericRetryMethod<IContextResponses>(
        {
          companyName,
          agentName,
          userQA: pseudoPrompt,
          language: session.language,
        },
        this._aiContextService.getResponseWoCat.bind(this._aiContextService),
        15000,
        5
      );
      const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
        finalResponse.response.toString()
      );
      console.info(finalResponse);
      console.info('CAN BE SENT: ', responseAnalysis);
      if (!!responseAnalysis) {
        return {
          success: true,
          data: finalResponse.response,
          score: 10,
        };
      }
      return {
        success: false,
        data: 'Non available but with heritage',
        score: 0,
      };
    }

    if (Array.isArray(contextsUuids)) {
      const getMoreBasedMetadataAnswers: IAIContext[] =
        await this._contextDAO.getCompanyQuestionDataMetaInfo(contextsUuids);
      getMoreBasedMetadataAnswers.forEach((i: any) => {
        companyMetadataString = `${companyMetadataString}${i.answer}\n`;
      });
    }

    getCompanyQuestionData.forEach((i: any) => {
      companyMetadataString = `${companyMetadataString}${i.answer}\n`;
    });
    // console.info('getCompanyQuestionData ', getCompanyQuestionData);
    // console.info('companyMetadataString ', companyMetadataString);
    // console.info('conversationDataSet ', conversationDataSet);

    const finalPrompt: string = this._langContent
      .getChatPrompts(session.language)
      .finalPrompt.replace('companyMetadataString', companyMetadataString)
      .replace('conversationDataSet', conversationDataSet);

    generateUserQAndAList[generateUserQAndAList.length - 1].content =
      finalPrompt;

    const finalResponse = await this.genericRetryMethod<IContextResponses>(
      {
        companyName,
        agentName,
        userQA: finalPrompt,
        language: session.language,
      },
      this._aiContextService.getResponseWoCat.bind(this._aiContextService),
      15000,
      5
    );
    const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
      finalResponse.response.toString()
    );
    console.info('finalResponse ', finalResponse);
    console.info('CAN BE SENT: ', responseAnalysis);
    if (!!responseAnalysis) {
      return {
        success: true,
        data: finalResponse.response,
        score: 0,
      };
    }
    return {
      success: false,
      data: 'Could not process the request',
      score: 0,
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
        console.info(`Attempt ${i + 1} failed. Retrying...`);
      }
    }

    throw new Error('Max retries reached');
  }
}
