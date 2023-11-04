import {
  AI_MESSAGE_ACTION_TYPE,
  ClosedType,
  ICompany,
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
  type IGeneratedResponse,
} from './ai.interfaces';
import { HistoryRetriever } from './usecases/historyRetirever.usecase';
import _ from 'lodash';
import { AIPriceService } from '../../common/utils/ai.utils';
import { AIModerationService } from './ai.moderation.service';
import { decryptOpenAiCustomKeyFromCompany } from '../crypto/utils';

export class AIChatService {
  // private readonly _langContent: PromptService = new PromptService();
  private readonly _sessionDAO: SessionDAO;
  private readonly _messageDAO: MessageDAO;
  private readonly _historyRetriever: HistoryRetriever;
  private readonly _contextDAO: ContextDAO;
  private readonly _categoryDAO: CategoryDAO;
  private readonly _messageOutService: MessagesOutService;
  private readonly _conversationDAO: ConversationDAO;
  private readonly _aiContextService: AIContextService;
  private readonly _aiCategoryService: AICategoryService;
  private readonly _embeddingsService: AIEmbeddingsService;
  private readonly _moderationService: AIModerationService;
  private readonly _aiPriceService: AIPriceService;
  private readonly CURRENT_WAITER_BLOCK: boolean;
  private readonly customApiKey: string | null = null;

  constructor(company?: ICompany) {
    // Daos
    this._sessionDAO = new SessionDAO();
    this._messageDAO = new MessageDAO();
    this._historyRetriever = new HistoryRetriever(this._messageDAO);
    this._contextDAO = new ContextDAO();
    this._categoryDAO = new CategoryDAO();
    this._conversationDAO = new ConversationDAO();

    // Services
    this._messageOutService = new MessagesOutService();

    // AI Services
    this.customApiKey = decryptOpenAiCustomKeyFromCompany(company);
    // CustomApiKey is a required param but can be string or null, in case of null it use the default dupin apikey.
    this._aiContextService = new AIContextService(this.customApiKey); 
    this._aiCategoryService = new AICategoryService(this.customApiKey);
    this._embeddingsService = new AIEmbeddingsService(this.customApiKey);
    this._moderationService = new AIModerationService(this.customApiKey);
    this._aiPriceService = new AIPriceService();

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
      return await this.generateResponseObject({
        success: false,
        response: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
      })
    }
    if (
      actualSession.currentWaiter !== currentWaiter &&
      this.CURRENT_WAITER_BLOCK
    ) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      const response = await this.generateResponseObject({
        success: false,
        response: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
      })
      Object.assign(response, {
        currentWaiterError: true
      })
      return response
    }
    const conversation =
      await this._conversationDAO.getByUuid(conversationUuid);
    if (
      conversation == null ||
      !conversation.company?.aiAgentName ||
      !conversation.company?.name
    ) {
      return await this.generateResponseObject({
        success: false,
        response: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
      })
    }
    const response = await this._messageDAO.getLastCustomerConversationMessages(conversation.conversationUuid, 0, 1);
    if(!_.isEmpty(response.data)) {
      const message: any = response.data[0];
      if(message.mimeType !== MessageTypes.TEXT) {
        return await this.generateResponseObject({
          success: false,
          response: `Message of type ${message.mimeType} not supported into AI yet.`,
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
        })
      }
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
    const messagesOrdered = await this.getLastCustomerOrderedMessages(
      conversation.conversationUuid
    );
    const isViolated = await this._moderationService.isViolatePolicy(messagesOrdered)
    if(isViolated) {
      console.info('Moderation indicates message of the user violation')
      return {
        success: false,
        data: 'Moderation indicates message of the user violation',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }
    if (!session.isWelcomed && conversation.closedType === ClosedType.SYSTEM) {
      // Conversacion revivida
      
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      
      session = await this.updateSessionCategory(
        companyUuid,
        session,
        messagesOrdered
      );
      if (!session.categoryUuid) {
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
            company: conversation.company,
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
          company: conversation.company,
          language: userQuestionLanguage || session.language,
          session,
        }
      );
      const response = await this.generateResponseObject({
        success: true,
        response: iaWelcomeResponse.response as string,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION
      })
      Object.assign(response, {
        currentWaiterError: false,
      })
      void this._messageOutService.processIncomingMessage(
        {
          ...conversation,
          currentWaiter: session.currentWaiter,
        },
        response
      );
    }
    if (!session.isWelcomed && conversation.closedType !== ClosedType.SYSTEM) {
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      const messagesOrdered = await this.getLastCustomerOrderedMessages(
        conversation.conversationUuid
      );
      session = await this.updateSessionCategory(
        companyUuid,
        session,
        messagesOrdered
      );
      if (!session.categoryUuid) {
        const isWelcomeMessage = await this.determinateWelcome(
          session,
          messagesOrdered
        );
        if (!isWelcomeMessage) {
          return await this.generateResponseObject({
            success: false,
            response: 'No category found',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
          })
        }
        const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          {
            company: conversation.company,
            message: messagesOrdered,
            session,
          }
        );
        return await this.generateResponseObject({
          success: true,
          response: iaWelcomeResponse.response as string,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION
        })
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
          company: conversation.company,
          language: userQuestionLanguage || session.language,
          session,
        }
      );
      const response = await this.generateResponseObject({
        success: true,
        response: iaWelcomeResponse.response as string,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION
      })
      Object.assign(response, {
        currentWaiterError: false,
      })
      void this._messageOutService.processIncomingMessage(
        {
          ...conversation,
          currentWaiter: session.currentWaiter,
        },
        response
      );
    }
    if (!session.categoryUuid) {
      session = await this.updateSessionCategory(
        companyUuid,
        session,
        messagesOrdered
      );
    }
    const history = await this._historyRetriever.stringFormat(session, 3, 50);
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
        history,
        userQuestionLanguage || session.language,
        session
      );
      if (isGoodbye) {
        console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
        return await this.generateResponseObject({
          success: true,
          response: isGoodbye as string,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
        })
      }
      return await this.generateResponseObject({
        success: false,
        response: 'Wrong category',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
      })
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
      return await this.generateResponseObject({
        success: false,
        response: 'No company or conversation found',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
      })
    }
    const lastMessage: IMessage =
      await this._messageOutService.getLastCustomerMessage(
        conversation.conversationUuid
      );
    const isViolated = await this._moderationService.isViolatePolicy(lastMessage.content!)
    if(isViolated) {
      console.info('Moderation indicates message of the user violation')
      return {
        success: false,
        data: 'Moderation indicates message of the user violation',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }
    const userQuestionLanguage: any = await exectWithRetry<string | boolean>(
      this._aiCategoryService.determineLanguage.bind(this._aiCategoryService),
      {
        message: lastMessage.content as string,
        session,
      }
    );
    const lastMessages = await this._historyRetriever.stringFormat(session, 3, 50);
    const isGoodbye = await this.determinateGoodbye(
      lastMessages,
      userQuestionLanguage || session.language,
      session
    );
    if (isGoodbye) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      return await this.generateResponseObject({
        success: true,
        response: isGoodbye as string,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
      })
    }

    let selectedQuestions: SelectedQuestions | any;

    if (!session.categoryUuid) {
      session = await this.updateSessionCategory(
        company?.companyUuid!,
        session,
        lastMessage.content as string
      );
    }

    if (!session.categoryUuid) {
      return await this.generateResponseObject({
        success: false,
        response: 'No category selected',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
      })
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
      session = await this.updateSessionCategory(
        company?.companyUuid!,
        session,
        lastMessage.content as string,
        [session.categoryUuid]
      );
      if (!session.categoryUuid) {
        if (session.metaInformation.length === 0) {
          return await this.generateResponseObject({
            success: false,
            response: 'null',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
          })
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
          return await this.generateResponseObject({
            success: false,
            response: 'null',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
          })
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
        return await this.generateResponseObject({
          success: false,
          response: 'null',
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
        })
      } else if (action === AIactionType.DECOUPLE) {
        return await this.generateResponseObject({
          success: false,
          response: 'null',
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
        })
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
    const history = await this._historyRetriever.getChatCompletionMessages(session);
    const answer = await exectWithRetry<IContextResponses>(
      this._aiContextService.getResponseWoCat.bind(this._aiContextService),
      {
        company: company!,
        companyMetadataString: metadata,
        conversationDataSet: history,
        session,
        lastMessage: lastMessage.content,
      }
    );
    const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
      answer.response.toString()
    );

    if (responseAnalysis) {
      if (action === AIactionType.FILE) {
        let fileContextAsociated = this.getFilesPropsFromContext(contextData);
        console.info('type', AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION);
        if (fileContextAsociated !== null) {
          return await this.generateResponseObject({
            success: true,
            response: answer.response as string,
            score: 10,
            type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
            file: fileContextAsociated
          });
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
  private async generateResponseObject(data: {
      success: boolean,
      response: string,
      score: number,
      type: AI_MESSAGE_ACTION_TYPE,
      file?: IAIFileContextProps
    }): Promise<IGeneratedResponse> {
    // if file exist and isActionFile i need to return the props too
    const isViolated = await this._moderationService.isViolatePolicy(data.response)
    if(isViolated) {
      console.info('Response from ai moderation indicates violation')
      return {
        success: false,
        data: 'Response from ai moderation indicates violation',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
      };
    }
    if (data.file?.isActionFile && data.file.mimeType !== MessageTypes.TEXT) {
      return {
        success: data.success,
        data: data.response,
        score: data.score,
        type: data.type,
        file: data.file,
      };
    }
    return {
      success: data.success,
      data: data.response,
      score: data.score,
      type: data.type,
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
    history: string,
    language: string,
    session: IAISession
  ): Promise<string | boolean> {
    const isGoodbye = await exectWithRetry<string | boolean>(
      this._aiCategoryService.determinateGoodbye.bind(this._aiCategoryService),
      {
        history,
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
  
  private async updateSessionCategory(
    companyUuid: string,
    session: IAISession,
    message: string,
    categoriesToAvoidUuid?: string[]
  ): Promise<IAISession> {
    // paginate through categories
    let currentRequest: IDataPaginator<IAICategory>;
    let page: number = 0;
    let categoriesSelected: IAICategory[] = [];
    let tokens = 0;
    try {
      do {
        currentRequest = await this._categoryDAO.getCompanyCategories({
          companyUuid,
          limit: Number(process.env.CONVERSATION_CATEGORIES_PAGE_LIMIT) ?? 10,
          page,
          categoriesToAvoidUuid
        });
        const {category: selectedCategory, tokens: usageTokens} =
          await this._embeddingsService.selectCategory(currentRequest.data, message);
        tokens += usageTokens
        if(selectedCategory) {
          categoriesSelected.push(selectedCategory);
        }
        page += 1;
      } while (page < currentRequest.totalPages);
    } catch (e) {
      console.error(
        `Error retrieving pages from categories. Total categories retrieved: ${categoriesSelected.length}`
      );
    }
    let newSession: IAISession | null = session;
    // If for some reason categoriesSelected is more than 1 i need to select just one for business purposes
    if(categoriesSelected.length > 1) {
      const {
        category: lastCategoryVerification, 
        tokens: t
      } = await this._embeddingsService.selectCategory(categoriesSelected, message)
      tokens += t;
      // i need to update the token usage and session pricing
      const { finalPrice } = this._aiPriceService.calculatePriceToken(
        tokens,
        0,
        process.env.OPENAI_EMBEDDINGS_MODEL ?? "text-embedding-ada-002",
        Boolean(this.customApiKey)
      )
      newSession = await this._sessionDAO.update(session.sessionUuid, {
        totalEmbeddingTokens: session.totalEmbeddingTokens + tokens,
        totalPrice: (session.totalPrice ?? 0) + finalPrice,
        categoryUuid: lastCategoryVerification?.categoryUuid
      })
      return newSession ?? session
    }
    const { finalPrice } = this._aiPriceService.calculatePriceToken(
      tokens, 
      0, 
      process.env.OPENAI_EMBEDDINGS_MODEL ?? "text-embedding-ada-002",
      Boolean(this.customApiKey)
    )
    const toUpdate = {
      totalEmbeddingTokens: session.totalEmbeddingTokens + tokens,
      totalPrice: (session.totalPrice?? 0) + finalPrice,
    }
    // From the other side... if categoriesSelected is empty the selection was unsuccessful
    if(_.isEmpty(categoriesSelected)) {
      newSession = await this._sessionDAO.update(session.sessionUuid, toUpdate)
      return newSession ?? session
    }
    Object.assign(toUpdate, {
      categoryUuid: categoriesSelected[0].categoryUuid
    })
    newSession = await this._sessionDAO.update(session.sessionUuid, toUpdate)
    return newSession ?? session
  }
}