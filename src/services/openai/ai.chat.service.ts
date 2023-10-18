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
import { type Document } from 'mongoose';
import {
  type ChatCompletionMessage,
  type ChatCompletionRole,
} from 'openai/resources/chat';
import { type IDataPaginator } from '../../common/types';
import { exectWithRetry } from '../../common/utils/retries.backoff';
import { CryptoService } from '../crypto/crypto.service';
import { CategoryDAO } from '../dao/category/category.dao';
import { ContextDAO } from '../dao/context/context.dao';
import { ConversationDAO } from '../dao/conversation/conversation.dao';
import { MessageDAO } from '../dao/message/message.dao';
import { SessionDAO } from '../dao/session/session.dao';
import { MessagesOutService } from '../messages/out.messages.service';
import { PromptService } from '../prompts/prompts.services';
import { AICategoryService } from './ai.categories.service';
import { AIContextService } from './ai.context.service';
import { AIEmbeddingsService } from './ai.enbeddings.service';
import {
  type IAIFileContextProps,
  type IContextResponses,
  type IDetermineCategoryResponse,
  type IGeneratedResponse,
  type SelectedQuestions,
} from './ai.interfaces';

export class AIChatService {
  private readonly _cryptoService: CryptoService = new CryptoService();
  private readonly _langContent: PromptService = new PromptService();
  private readonly _sessionDAO: SessionDAO = new SessionDAO();
  private readonly _messageDAO: MessageDAO = new MessageDAO();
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
  private customOpenAiKey: string | null = null;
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
      conversation.company.openAiPrivateKey &&
      conversation.company.openAIKey
    ) {
      console.info(
        'Setting private key to company' + conversation.company.name
      );
      try {
        this.customOpenAiKey = this._cryptoService.decrypt(
          conversation.company.openAIKey
        );
      } catch (err: any) {
        return {
          success: false,
          data: 'Error when trying to decrypt openai private key',
          score: 0,
          type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
        };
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

  private async calculateCategory(
    conversationUuid: string,
    companyUuid: string,
    actualSession: IAISession,
    customOpenAiKey: string | null
  ): Promise<IDetermineCategoryResponse> {
    console.log('Se comienza validando si existe categoria.');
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
      messagesOrdered,
      customOpenAiKey
    );
    await this.updateSessionCategory(
      actualSession,
      listCategories,
      category.category
    );
    console.log({ category });
    return category;
  }

  private async reselectAndChangeCategory(
    conversationUuid: string,
    companyUuid: string,
    actualSession: IAISession,
    customOpenAiKey: string | null
  ): Promise<IDetermineCategoryResponse> {
    console.log('Se comienza validando si existe categoria.');
    const lastCategory = actualSession.categoryUuid;
    const messagesOrdered =
      await this.getLastCustomerOrderedMessages(conversationUuid);
    const listCategories =
      await this._categoryDAO.getCompanyCategories(companyUuid);
    const filteredCategories = listCategories.data.filter(
      (i: any) => i.categoryUuid !== lastCategory
    );
    const categoryKeywords = await this.getCategoryKeywords(filteredCategories);
    const category: IDetermineCategoryResponse = await this.determineCategory(
      actualSession,
      categoryKeywords,
      messagesOrdered,
      customOpenAiKey
    );
    await this.updateSessionCategory(
      actualSession,
      listCategories,
      category.category
    );
    console.log({ secondCategorySelection: category });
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
        session,
        this.customOpenAiKey
      );
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      console.log('Se actualizo la sesion revivida');
      const messagesOrdered = await this.getLastCustomerOrderedMessages(
        conversation.conversationUuid
      );
      if (!categoryResponse.success) {
        const isWelcomeMessage = await this.determinateWelcome(
          session,
          messagesOrdered,
          this.customOpenAiKey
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
        console.log(
          'Se envio mensaje a travez de la cola de rabbit: ',
          iaWelcomeResponse.response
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
          company: conversation.company,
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
      console.log(
        'Se envio mensaje a travez de la cola de rabbit: ',
        iaWelcomeResponse.response
      );
    }
    if (!session.isWelcomed) {
      await this.calculateCategory(
        conversation.conversationUuid,
        companyUuid,
        session,
        this.customOpenAiKey
      );
      await this._sessionDAO.update(session.sessionUuid, { isWelcomed: true });
      console.log('Se actualizo la sesion');
      const messagesOrdered = await this.getLastCustomerOrderedMessages(
        conversation.conversationUuid
      );
      console.log('Se valida si la categoria es valida.');
      if (!session.categoryUuid) {
        console.log('NO SE ENCONTRO CATEGORIA O LA MISMA ES NULL');
        const isWelcomeMessage = await this.determinateWelcome(
          session,
          messagesOrdered,
          this.customOpenAiKey
        );
        if (!isWelcomeMessage) {
          return {
            success: false,
            data: 'No category found',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
        console.log(
          'El mensaje del usuario es un saludo... Pidiendo a la IA que salude...'
        );
        const iaWelcomeResponse = await exectWithRetry<IContextResponses>(
          this._aiContextService.getWelcomeMessage.bind(this._aiContextService),
          {
            company: conversation.company,
            message: messagesOrdered,
            session,
          }
        );
        console.log(
          'Se envio mensaje a travez de la cola de rabbit: ',
          iaWelcomeResponse.response
        );
        return {
          success: true,
          data: iaWelcomeResponse.response,
          score: 10,
          type: AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
        };
      }
      console.log('Se valido la categoria ok.');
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
          company: conversation.company,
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
      console.log(
        'Se esta por mandar mensaje a travez de rabbit, no es una conversacion revivida'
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
      console.log(
        'Se envio mensaje a travez de la cola de rabbit: ',
        iaWelcomeResponse.response
      );
    }
    console.log('La conversacion ya se ha dado la bienvenida');
    if (!session.categoryUuid) {
      await this.calculateCategory(
        conversation.conversationUuid,
        companyUuid,
        session,
        this.customOpenAiKey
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
          company: conversation.company,
        }
      );
      const isGoodbye = await this.determinateGoodbye(
        lastMessage.content as string,
        userQuestionLanguage || session.language,
        session,
        this.customOpenAiKey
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
    session: Document<IAISession> | IAISession | any
  ): Promise<IGeneratedResponse> {
    let questionListFromCategory: any = [];
    let companyMetadataString: string = '';

    const conversationData: IConversation | null =
      await this._conversationDAO.getByUuid(session.conversationUuid);
    if (
      conversationData == null ||
      !conversationData.company?.aiAgentName ||
      !conversationData.company?.name
    ) {
      return {
        success: false,
        data: 'null',
        score: 0,
        type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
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
    await this.calculateCategory(
      conversationData.conversationUuid,
      conversationData.company.companyUuid,
      session,
      this.customOpenAiKey
    );
    const generateUserQAndAList: ChatCompletionMessage[] | any =
      getLastMessages.data.reverse().map((i: any) => {
        const role: ChatCompletionRole = i.fromMe ? 'assistant' : 'user';
        const content: string = i.content;
        return {
          role,
          content,
        };
      });
    const userQuestion: string =
      generateUserQAndAList[generateUserQAndAList.length - 1].content;
    // console.info({ generateUserQAndAList });
    const userQuestionLanguage: string | boolean = await exectWithRetry<
      string | boolean
    >(this._aiCategoryService.determineLanguage.bind(this._aiCategoryService), {
      message: userQuestion,
      session,
      customOpenAiKey: this.customOpenAiKey,
    });
    let isGoodbye: string | boolean = false;
    if (getLastMessages.data.some((i: any) => i.fromMe)) {
      // If the ai respond yet, i need to determinate if the user is saying goodbye
      isGoodbye = await this.determinateGoodbye(
        userQuestion,
        userQuestionLanguage || session.language,
        session,
        this.customOpenAiKey
      );
    }
    if (isGoodbye) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION);
      return {
        success: true,
        data: isGoodbye,
        score: 10,
        type: AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION,
      };
    }
    const getQAFromCategory: IDataPaginator<Document<IAIContext>> =
      await this._contextDAO.getQAByCategoryUuid(session.categoryUuid, 0, 100);
    getQAFromCategory.data.forEach((i: any) => {
      questionListFromCategory = [...questionListFromCategory, i.question];
    });
    let selectedQuestions: any = await exectWithRetry<SelectedQuestions>(
      this._aiCategoryService.getDataSetQuestions.bind(this._aiCategoryService),
      {
        availableQuestions: questionListFromCategory,
        contextCuestion: userQuestion,
        session,
        customOpenAiKey: this.customOpenAiKey,
      }
    );
    if (Array.isArray(selectedQuestions)) {
      // selectedQuestions must be only the most relevant question.
      selectedQuestions = [...selectedQuestions.slice(0, 4)];
    }
    let getCompanyQuestionData: IAIContext[] =
      await this._contextDAO.getCompanyQuestionData(
        session.categoryUuid,
        selectedQuestions
      );
    let fileContextAsociated = this.getFilesPropsFromContext(
      getCompanyQuestionData
    );
    console.log({ fileContextAsociated });
    let questionsMetaUuids: string[] = getCompanyQuestionData.map(
      (i: any) => i.contextUuid
    );
    let findAndUpdateSessionMetaInfo: IAISession =
      await this._sessionDAO.getAndUpdateMetaInfo(
        session.sessionUuid,
        questionsMetaUuids
      );

    let contextsUuids: string[] = findAndUpdateSessionMetaInfo.metaInformation;
    if (!selectedQuestions) {
      if (session.metaInformation.length === 0) {
        // Retry category selection and question selection and if not found again decouple
        const categoryResponse = await this.reselectAndChangeCategory(
          conversationData.conversationUuid,
          conversationData.company.companyUuid,
          session,
          this.customOpenAiKey
        );
        if (!categoryResponse.success) {
          return {
            success: false,
            data: 'Non available',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
        const getQAFromCategory: IDataPaginator<Document<IAIContext>> =
          await this._contextDAO.getQAByCategoryUuid(
            session.categoryUuid,
            0,
            100
          );
        getQAFromCategory.data.forEach((i: any) => {
          questionListFromCategory = [...questionListFromCategory, i.question];
        });
        selectedQuestions = await exectWithRetry<SelectedQuestions>(
          this._aiCategoryService.getDataSetQuestions.bind(
            this._aiCategoryService
          ),
          {
            availableQuestions: questionListFromCategory,
            contextCuestion: userQuestion,
            session,
            customOpenAiKey: this.customOpenAiKey,
          }
        );
        if (Array.isArray(selectedQuestions)) {
          selectedQuestions = [...selectedQuestions.slice(0, 4)];
          getCompanyQuestionData =
            await this._contextDAO.getCompanyQuestionData(
              session.categoryUuid,
              selectedQuestions
            );
          fileContextAsociated = this.getFilesPropsFromContext(
            getCompanyQuestionData
          );
          console.log({ fileContextAsociated });
          questionsMetaUuids = getCompanyQuestionData.map(
            (i: any) => i.contextUuid
          );
          findAndUpdateSessionMetaInfo =
            await this._sessionDAO.getAndUpdateMetaInfo(
              session.sessionUuid,
              questionsMetaUuids
            );
          console.log({ questionsMetaUuids });
          contextsUuids = questionsMetaUuids;
        } else {
          return {
            success: false,
            data: 'Non available',
            score: 0,
            type: AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION,
          };
        }
      }
      console.log({ contextsUuids });
      const getMoreBasedMetadataAnswers: IAIContext[] =
        await this._contextDAO.getCompanyQuestionDataMetaInfo(contextsUuids);
      getMoreBasedMetadataAnswers.forEach((i: IAIContext) => {
        const question = i.question as string;
        const answer = i.answer as string;
        companyMetadataString = `${companyMetadataString}\nQ: ${question}: A: ${answer}\n`;
      });
      const systemInstruction: string = this._langContent
        .getConPrompts(session.language)
        .getResponseInstruction.replace(/{{companyName}}/g, companyName)
        .replace(/{{agentName}}/g, agentName)
        .replace(/{{language}}/g, userQuestionLanguage || session.language);
      const finalResponse = await exectWithRetry<IContextResponses>(
        this._aiContextService.getResponseWoCat.bind(this._aiContextService),
        {
          instruction: systemInstruction,
          session,
          conversationDataSet: generateUserQAndAList,
          companyMetadataString,
          userLanguage: userQuestionLanguage || session.language,
          customOpenAiKey: this.customOpenAiKey,
        }
      );
      const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
        finalResponse.response.toString()
      );
      console.info('CAN BE SENT: ', responseAnalysis);
      if (responseAnalysis) {
        console.info('type', AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION);
        return {
          success: true,
          data: finalResponse.response,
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
    if (Array.isArray(contextsUuids)) {
      const getMoreBasedMetadataAnswers: IAIContext[] =
        await this._contextDAO.getCompanyQuestionDataMetaInfo(contextsUuids);
      getMoreBasedMetadataAnswers.forEach((i: IAIContext) => {
        const answer = i.answer as string;
        companyMetadataString = `${companyMetadataString}${answer}\n`;
      });
    }

    getCompanyQuestionData.forEach((i: IAIContext) => {
      const answer = i.answer as string;
      companyMetadataString = `${companyMetadataString}${answer}\n`;
    });

    const systemInstruction: string = this._langContent
      .getConPrompts(session.language)
      .getResponseInstruction.replace(/{{companyName}}/gi, companyName)
      .replace(/{{agentName}}/gi, agentName)
      .replace(/{{language}}/gi, userQuestionLanguage || session.language);
    const finalResponse = await exectWithRetry<IContextResponses>(
      this._aiContextService.getResponseWoCat.bind(this._aiContextService),
      {
        instruction: systemInstruction,
        session,
        conversationDataSet: generateUserQAndAList,
        companyMetadataString,
        userLanguage: userQuestionLanguage || session.language,
        customOpenAiKey: this.customOpenAiKey,
      }
    );
    const responseAnalysis: boolean = this._aiCategoryService.analyzeResponse(
      finalResponse.response.toString()
    );
    console.info('CAN BE SENT: ', responseAnalysis);
    if (responseAnalysis) {
      console.info('type', AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION);
      if (fileContextAsociated != null) {
        return await this.generateResponseObject(
          true,
          finalResponse.response,
          10,
          AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION,
          fileContextAsociated
        );
      }
      return await this.generateResponseObject(
        true,
        finalResponse.response,
        10,
        AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION
      );
    }
    console.info('type', AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION);
    return await this.generateResponseObject(
      false,
      'Could not process the request',
      0,
      AI_MESSAGE_ACTION_TYPE.DECOUPLE_CONVERSATION
    );
  }

  private getFilesPropsFromContext(
    context: IAIContext[]
  ): IAIFileContextProps | null {
    // check the hasFile prop and just get the first one
    console.log({ contexts: context });
    if (!Array.isArray(context) || context.length === 0) return null;
    const hasFile = context[0].hasFile;
    if (!hasFile) return null;

    return {
      hasFile: context[0].hasFile,
      fileUrl: context[0].fileUrl?.toString() ?? null,
      mimeType: context[0].mimeType,
      fileName: context[0].filename?.toString() ?? null,
    };
  }

  private async generateResponseObject(
    success: boolean,
    response: any,
    score: number,
    type: AI_MESSAGE_ACTION_TYPE,
    file?: IAIFileContextProps
  ): Promise<IGeneratedResponse> {
    // if file exist and hasFile i need to return the props too
    if (file?.hasFile && file.mimeType !== MessageTypes.TEXT) {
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
    console.log({ conversationUuid });
    const lastMessages =
      await this._messageDAO.getLastCustomerConversationMessages(
        conversationUuid,
        0,
        10
      );
    console.log({ lastMessages });
    const messagesOrdered = lastMessages.data
      .map((i: any) => i.content)
      .reverse()
      .join('\n');
    return messagesOrdered;
  }

  private async determinateGoodbye(
    message: string,
    language: string,
    session: IAISession,
    customOpenAiKey: string | null
  ): Promise<string | boolean> {
    const isGoodbye = await exectWithRetry<string | boolean>(
      this._aiCategoryService.determinateGoodbye.bind(this._aiCategoryService),
      {
        message,
        language,
        session,
        customOpenAiKey,
      }
    );
    if (!isGoodbye) return false;
    return isGoodbye;
  }

  private async determinateWelcome(
    session: IAISession,
    messagesOrdered: string,
    customOpenAiKey: string | null
  ): Promise<boolean> {
    console.log({ messagesOrdered });
    const result = await exectWithRetry<IContextResponses>(
      this._aiCategoryService.determinateWelcome.bind(this._aiCategoryService),
      {
        message: messagesOrdered,
        session,
        customOpenAiKey,
      }
    );
    return !!result.response;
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
    message: string,
    customOpenAiKey: string | null
  ): Promise<IDetermineCategoryResponse> {
    const category = await exectWithRetry(
      this._embeddingsService.selectCategory.bind(this._embeddingsService),
      {
        categories: categoryKeywords,
        message,
        session,
        customOpenAiKey,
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
