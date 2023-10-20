import {
  AI_MESSAGE_ACTION_TYPE,
  ClosedType,
  type IConversation,
} from '@dupin/dupin-knex';
import {
  MessageTypes,
  type IAICategory,
  type IAIContext,
  type IAISession,
  type IMessage,
} from '@dupin/mongoose';
import { AIactionType } from '@dupin/mongoose/dist/models/context/aiContext.interfaces';
import { type Document } from 'mongoose';
import { type IDataPaginator } from '../../common/types';
import { exectWithRetry } from '../../common/utils/retries.backoff';
import { CategoryDAO } from '../dao/category/category.dao';
import { ContextDAO } from '../dao/context/context.dao';
import { ConversationDAO } from '../dao/conversation/conversation.dao';
import { MessageDAO } from '../dao/message/message.dao';
import { SessionDAO } from '../dao/session/session.dao';
import { MessagesOutService } from '../messages/out.messages.service';
import { AICategoryService } from './ai.categories.service';
import { AIContextService } from './ai.context.service';
import { AIEmbeddingsService } from './ai.enbeddings.service';
import {
  SelectedQuestions,
  type IAIFileContextProps,
  type IContextResponses,
  type IDetermineCategoryResponse,
  type IGeneratedResponse,
} from './ai.interfaces';
import { HistoryRetriever } from './usecases/historyRetirever.usecase';

export class AIChatService {
  // private readonly _langContent: PromptService = new PromptService();
  private readonly _sessionDAO: SessionDAO = new SessionDAO();
  private readonly _messageDAO: MessageDAO = new MessageDAO();
  private readonly _historyRetriever: HistoryRetriever = new HistoryRetriever(
    this._messageDAO
  );
  private readonly _contextDAO: ContextDAO = new ContextDAO();
  private readonly _categoryDAO: CategoryDAO = new CategoryDAO();
  private readonly _messageOutService: MessagesOutService =
    new MessagesOutService();

  private readonly _aiContextService: AIContextService = new AIContextService();
  private readonly _aiCategoryService: AICategoryService =
    new AICategoryService();

  private readonly _conversationDAO: ConversationDAO = new ConversationDAO();

  private readonly _embeddingsService: AIEmbeddingsService =
    new AIEmbeddingsService();

  private readonly CURRENT_WAITER_BLOCK: boolean;
  constructor() {
    this.CURRENT_WAITER_BLOCK = process.env.CURRENT_WAITER_BLOCK !== 'false';
  }

  /**
   * Triggers from a conversation and company data the reactor ai response request.
   * @param conversationUuid Id of the current active conversation
   * @param companyUuid Id of the company that conversation belongs
   * @param currentWaiter
   * @returns
   */
  public async generateResponse(
    conversationUuid: string,
    companyUuid: string,
    currentWaiter: string
  ): Promise<IGeneratedResponse> {
    const actualSession: Document<IAISession> | null | any =
      await this._sessionDAO.getByConversationUuid(conversationUuid);
    if (!actualSession) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      return {
        success: false,
        data: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
      };
    }
    if (
      actualSession.currentWaiter !== currentWaiter &&
      this.CURRENT_WAITER_BLOCK
    ) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      return {
        success: false,
        data: 'null',
        score: 0,
        currentWaiterError: true,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
      };
    }
    const conversation =
      await this._conversationDAO.getByUuid(conversationUuid);
    if (
      conversation == null ||
      !conversation.company?.aiAgentName ||
      !conversation.company?.name
    ) {
      return {
        success: false,
        data: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }

    if (
      !actualSession.categoryUuid ||
      (!actualSession.isWelcomed &&
        conversation.closedType === ClosedType.SYSTEM)
    ) {
      return await this.processResponseWithoutSession(
        conversation,
        companyUuid,
        actualSession
      );
    }
    return await this.processResponseWithSession(actualSession);
  }

  private async calculateCategory(
    conversationUuid: string,
    companyUuid: string,
    actualSession: IAISession
  ): Promise<IDetermineCategoryResponse> {
    const messagesOrdered =
      await this.getLastCustomerOrderedMessages(conversationUuid);
    const listCategories =
      await this._categoryDAO.getCompanyCategories(companyUuid);
    const categoryKeywords = await this.getCategoryKeywords(
      listCategories.data
    );
    const category: IDetermineCategoryResponse = await this.determineCategory(
      actualSession,
      categoryKeywords,
      messagesOrdered
    );
    await this.updateSessionCategory(
      actualSession,
      listCategories,
      category.category
    );
    console.info({ category });
    return category;
  }

  private async reselectAndChangeCategory(
    companyUuid: string,
    actualSession: IAISession
  ): Promise<IDetermineCategoryResponse> {
    const lastCategory = actualSession.categoryUuid;
    const messagesOrdered = await this.getLastCustomerOrderedMessages(
      actualSession.conversationUuid
    );
    const listCategories =
      await this._categoryDAO.getCompanyCategories(companyUuid);
    const filteredCategories = listCategories.data.filter(
      (i: any) => i.categoryUuid !== lastCategory
    );
    const categoryKeywords = await this.getCategoryKeywords(filteredCategories);
    const category: IDetermineCategoryResponse = await this.determineCategory(
      actualSession,
      categoryKeywords,
      messagesOrdered
    );
    await this.updateSessionCategory(
      actualSession,
      listCategories,
      category.category
    );
    console.info({ secondCategorySelection: category });
    return category;
  }

  /**
   * It takes care of getting a welcome message for the user in case the conversation
   * has not started and determines a category for the conversation.
   * @param conversationUuid Id of the current active conversation
   * @param companyUuid Id of the company that conversation belongs
   * @param session
   * @returns
   */
  private async processResponseWithoutSession(
    conversation: IConversation,
    companyUuid: string,
    session: IAISession
  ): Promise<IGeneratedResponse> {
    if (!session.isWelcomed && conversation.closedType === ClosedType.SYSTEM) {
      // Conversacion revivida
      const categoryResponse = await this.calculateCategory(
        conversation.conversationUuid,
        companyUuid,
        session
      );
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      const messagesOrdered = await this.getLastCustomerOrderedMessages(
        conversation.conversationUuid
      );
      if (!categoryResponse.success) {
        const isWelcomeMessage = await this.determinateWelcome(
          session,
          messagesOrdered
        );
        if (!isWelcomeMessage)
          return {
            success: false,
            data: 'No category found',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          {
            agentName: conversation.company?.aiAgentName,
            companyName: conversation.company?.name,
            message: messagesOrdered,
            session,
          }
        );
        return {
          success: true,
          data: iaWelcomeResponse.response,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
        };
      }
      const lastMessage: IMessage =
        await this._messageOutService.getLastCustomerMessage(
          conversation.conversationUuid
        );
      const userQuestionLanguage: string | boolean = await exectWithRetry<
        string | boolean
      >(
        this._aiCategoryService.determineLanguage.bind(this._aiCategoryService),
        {
          message: lastMessage.content,
          session,
        }
      );
      const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
        this._aiContextService.getWelcomeMessageWithCat.bind(
          this._aiContextService
        ),
        {
          agentName: conversation.company?.aiAgentName,
          companyName: conversation.company?.name,
          language: userQuestionLanguage || session.language,
          session,
        }
      );

      void this._messageOutService.processIncomingMessage(
        {
          ...conversation,
          currentWaiter: session.currentWaiter,
        },
        {
          success: true,
          data: iaWelcomeResponse.response,
          currentWaiterError: false,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
        }
      );
    }
    if (!session.isWelcomed && conversation.closedType !== ClosedType.SYSTEM) {
      await this.calculateCategory(
        conversation.conversationUuid,
        companyUuid,
        session
      );
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      const messagesOrdered = await this.getLastCustomerOrderedMessages(
        conversation.conversationUuid
      );
      if (!session.categoryUuid) {
        const isWelcomeMessage = await this.determinateWelcome(
          session,
          messagesOrdered
        );
        if (!isWelcomeMessage) {
          return {
            success: false,
            data: 'No category found',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
        const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          {
            agentName: conversation.company?.aiAgentName,
            companyName: conversation.company?.name,
            message: messagesOrdered,
            session,
          }
        );
        return {
          success: true,
          data: iaWelcomeResponse.response,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
        };
      }
      const lastMessage: IMessage =
        await this._messageOutService.getLastCustomerMessage(
          conversation.conversationUuid
        );
      const userQuestionLanguage: string | boolean = await exectWithRetry<
        string | boolean
      >(
        this._aiCategoryService.determineLanguage.bind(this._aiCategoryService),
        {
          message: lastMessage.content,
          session,
        }
      );
      const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
        this._aiContextService.getWelcomeMessageWithCat.bind(
          this._aiContextService
        ),
        {
          agentName: conversation.company?.aiAgentName,
          companyName: conversation.company?.name,
          language: userQuestionLanguage || session.language,
          session,
        }
      );
      void this._messageOutService.processIncomingMessage(
        {
          ...conversation,
          currentWaiter: session.currentWaiter,
        },
        {
          success: true,
          data: iaWelcomeResponse.response,
          currentWaiterError: false,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
        }
      );
    }
    if (!session.categoryUuid) {
      await this.calculateCategory(
        conversation.conversationUuid,
        companyUuid,
        session
      );
    }
    if (!session.categoryUuid) {
      const lastMessage = await this._messageOutService.getLastCustomerMessage(
        conversation.conversationUuid
      );
      const userQuestionLanguage: any = await exectWithRetry<string | boolean>(
        this._aiCategoryService.determineLanguage.bind(this._aiCategoryService),
        {
          message: lastMessage.content as string,
          session,
        }
      );
      const isGoodbye = await this.determinateGoodbye(
        lastMessage.content as string,
        userQuestionLanguage || session.language,
        session
      );
      if (isGoodbye) {
        console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
        return {
          success: true,
          data: isGoodbye,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
        };
      }
      return {
        success: false,
        data: 'Wrong category',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }

    return await this.processResponseWithSession(session);
  }

  private async processResponseWithSession(
    session: IAISession
  ): Promise<IGeneratedResponse> {
    const conversation: IConversation | null =
      await this._conversationDAO.getByUuid(session.conversationUuid);
    const company = conversation?.company;
    if (!company || !conversation) {
      return {
        success: false,
        data: 'No company or conversation found',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }
    const lastMessage: IMessage = await this._messageOutService.getLastCustomerMessage(
      conversation.conversationUuid
    );
    const userQuestionLanguage: any = await exectWithRetry<string | boolean>(
      this._aiCategoryService.determineLanguage.bind(this._aiCategoryService),
      {
        message: lastMessage.content as string,
        session,
      }
    );
    const isGoodbye = await this.determinateGoodbye(
      lastMessage.content as string,
      userQuestionLanguage || session.language,
      session
    );
    if (isGoodbye) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      return {
        success: true,
        data: isGoodbye,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
      };
    }

    const history = await this._historyRetriever.getString(session);
    let selectedQuestions: SelectedQuestions | any;

    if (!session.categoryUuid) {
      await this.calculateCategory(
        conversation?.conversationUuid!,
        company?.companyUuid!,
        session
      );
    }

    if (!session.categoryUuid) {
      return {
        success: false,
        data: 'No category selected',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }

    let questions: any[] = [];
    const contextsPaginator = await this._contextDAO.getQAByCategoryUuid(
      session.categoryUuid!,
      0,
      100
    );

    contextsPaginator.data.forEach((i: IAIContext | any) => {
      questions = [...questions, i.question];
    });

    selectedQuestions = await exectWithRetry<SelectedQuestions>(
      this._aiCategoryService.getDataSetQuestions.bind(this._aiCategoryService),
      {
        availableQuestions: questions,
        contextCuestion: lastMessage.content,
        session,
      }
    );

    if (
      !selectedQuestions ||
      (Array.isArray(selectedQuestions) && selectedQuestions.length === 0)
    ) {
      const { success } = await this.reselectAndChangeCategory(
        company?.companyUuid!,
        session
      );
      if (!success) {
        if (session.metaInformation.length === 0) {
          return {
            success: false,
            data: 'null',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
      } else {
        const contextsPaginator = await this._contextDAO.getQAByCategoryUuid(
          session.categoryUuid!,
          0,
          100
        );
        contextsPaginator.data.forEach((i: IAIContext | any) => {
          questions = [...questions, i.question];
        });
        selectedQuestions = await exectWithRetry<SelectedQuestions>(
          this._aiCategoryService.getDataSetQuestions.bind(
            this._aiCategoryService
          ),
          {
            availableQuestions: questions,
            contextCuestion: lastMessage.content,
            session,
          }
        );
        if (
          !selectedQuestions ||
          (Array.isArray(selectedQuestions) && selectedQuestions.length === 0)
        ) {
          return {
            success: false,
            data: 'null',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
      }
    }

    // Here i have questions
    const contextData = await this._contextDAO.getCompanyQuestionData(
      session.categoryUuid!,
      selectedQuestions
    );
    let action: AIactionType = AIactionType.TEXT;
    if (contextData.length > 0) {
      action = this.verifyContextAction(contextData);
    }
    if (typeof action === typeof AIactionType) {
      if (action === AIactionType.CLOSE_CONVERSATION) {
        return {
          success: false,
          data: 'null',
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
        };
      } else if (action === AIactionType.DECOUPLE) {
        return {
          success: false,
          data: 'null',
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
        };
      } else if (action === AIactionType.FLOWS) {
        // TODO: First we need to finish flows integration.
      }
    }
    const sessionUpdated = await this._sessionDAO.getAndUpdateMetaInfo(
      session.sessionUuid,
      contextData.map((context) => context.contextUuid!)
    );
    const contextMeta: IAIContext[] =
      await this._contextDAO.getCompanyQuestionDataMetaInfo(
        sessionUpdated.metaInformation
      );
    const metadata = contextMeta
      .map((context) => {
        return `Question:${context.question}. Answer: ${context.answer}`;
      })
      .join('\n');

    const answer = await exectWithRetry<IContextResponses>(
      this._aiContextService.getResponseWoCat.bind(this._aiContextService),
      {
        company: company!,
        companyMetadataString: metadata,
        conversationDataSet: history,
        session,
        lastMessage: lastMessage.content
      }
    );
    const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
      answer.response.toString()
    );

    if (responseAnalysis) {
      if (action === AIactionType.FILE) {
        let fileContextAsociated = this.getFilesPropsFromContext(contextData);
        console.info('type', AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION);
        if (fileContextAsociated != null) {
          return await this.generateResponseObject(
            true,
            answer.response,
            10,
            AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
            fileContextAsociated
          );
        }
      }
      return {
        success: true,
        data: answer.response,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
      };
    }
    console.info('type', AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION);
    return {
      success: false,
      data: 'Non available but with heritage',
      score: 0,
      type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
    };
  }

  // @ts-ignore
  private getFilesPropsFromContext(
    contexts: IAIContext[]
  ): IAIFileContextProps | null {
    if (!Array.isArray(contexts) || contexts.length === 0) return null;
    const isActionFile = contexts[0].contextAction === AIactionType.FILE;
    if (!isActionFile) return null;

    return {
      isActionFile,
      fileUrl: contexts[0].fileUrl?.toString() ?? null,
      mimeType: contexts[0].mimeType,
      fileName: contexts[0].filename?.toString() ?? null,
    };
  }

  // @ts-ignore
  private async generateResponseObject(
    success: boolean,
    response: any,
    score: number,
    type: AI_MESSAGE_ACTION_TYPE,
    file?: IAIFileContextProps
  ): Promise<IGeneratedResponse> {
    // if file exist and isActionFile i need to return the props too
    if (file?.isActionFile && file.mimeType !== MessageTypes.TEXT) {
      return {
        success,
        data: response,
        score,
        type,
        file,
      };
    }
    return {
      success,
      data: response,
      score,
      type,
    };
  }

  private async getLastCustomerOrderedMessages(
    conversationUuid: string
  ): Promise<string> {
    const lastMessages =
      await this._messageDAO.getLastCustomerConversationMessages(
        conversationUuid,
        0,
        10
      );
    const messagesOrdered = lastMessages.data
      .map((i: any) => i.content)
      .reverse()
      .join('\n');
    return messagesOrdered;
  }

  private async determinateGoodbye(
    message: string,
    language: string,
    session: IAISession
  ): Promise<string | boolean> {
    const isGoodbye = await exectWithRetry<string | boolean>(
      this._aiCategoryService.determinateGoodbye.bind(this._aiCategoryService),
      {
        message,
        language,
        session,
      }
    );
    if (!isGoodbye) return false;
    return isGoodbye;
  }

  private async determinateWelcome(
    session: IAISession,
    messagesOrdered: string
  ): Promise<boolean> {
    const result = await exectWithRetry<IContextResponses>(
      this._aiCategoryService.determinateWelcome.bind(this._aiCategoryService),
      {
        message: messagesOrdered,
        session,
      }
    );
    return !!result.response;
  }

  // @ts-ignore
  private verifyContextAction(contexts: IAIContext[]): ActionType {
    const priorities: Record<AIactionType, number> = {
      [AIactionType.CLOSE_CONVERSATION]: 99,
      [AIactionType.DECOUPLE]: 50,
      [AIactionType.FLOWS]: 30,
      [AIactionType.FILE]: 10,
      [AIactionType.TEXT]: 1,
    };

    const highestPriorityContext = contexts.reduce((highest, context) => {
      const currentPriority = priorities[context.contextAction];
      const highestContextPriority = highest
        ? priorities[highest.contextAction]
        : 0;

      return currentPriority > highestContextPriority ? context : highest;
    }, contexts[0]);

    return highestPriorityContext.contextAction;
  }

  private async getCategoryKeywords(
    listCategories: Array<Document<IAICategory>>
  ): Promise<string[]> {
    const categoryKeywords: string[] = listCategories.map(
      (i: any) => i.keyword
    );
    return categoryKeywords;
  }

  private async determineCategory(
    session: IAISession,
    categoryKeywords: string[],
    message: string
  ): Promise<IDetermineCategoryResponse> {
    const category = await exectWithRetry(
      this._embeddingsService.selectCategory.bind(this._embeddingsService),
      {
        categories: categoryKeywords,
        message,
        session,
      }
    );
    if (!category) {
      return {
        success: false,
        category: null,
      };
    }
    return {
      success: true,
      category,
    };
  }

  private async updateSessionCategory(
    session: IAISession,
    listCategories: IDataPaginator<Document<IAICategory>>,
    category: string | null
  ): Promise<void> {
    const findCategory: any = listCategories.data.find(
      (i: any) => i.keyword === category
    );
    if (findCategory) {
      await this._sessionDAO.update(session.sessionUuid, {
        categoryUuid: findCategory.categoryUuid || null,
      });
      Object.assign(session, {
        categoryUuid: findCategory.categoryUuid || null,
      });
    }
  }
}
