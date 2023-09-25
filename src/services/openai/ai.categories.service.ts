import {
  ChatCompletionRequestMessage,
  CreateChatCompletionResponse,
} from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses, IDetermineCategoryResponse, IRequestDataSetQuestion, SelectedQuestions } from './ai.interfaces';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import { IAISession } from '@dupin/mongoose';

export class AICategoryService extends AIConfigService {
  private _langContent: PromptService = new PromptService();
  private _openAiChatCompletion: AiChatCompletion = new AiChatCompletion();
  constructor() {
    super();
  }

  public async getDataSetQuestions(data: IRequestDataSetQuestion): Promise<SelectedQuestions> {
    const {
      availableQuestions,
      contextCuestion,
      session
    } = data;
    let questions: string = '';
    availableQuestions.forEach((i: any) => {
      questions = `${questions},${i}`;
    });
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .getDatasetQuestions
          .replace(/{{questions}}/g, questions),
      },
      {
        role: 'user',
        content: contextCuestion.toString(),
      },
    ];
    const response: CreateChatCompletionResponse =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel!,
        session,
      });
    const message: string | undefined = response.choices[0].message?.content;
    let responseProcessed: any;
    responseProcessed = message;
    if (message && message.includes('{') && message.includes('}')) {
      responseProcessed = JSON.parse(message);
      if (responseProcessed.questions.length === 0) return false;
      return responseProcessed.questions;
    }

    return this.analyzeResponse(responseProcessed);
  }

  public async determinateWelcome(data: any): Promise<IContextResponses> {
    const { message, session } = data;

    const condition = this._langContent.getCategoryPrompts(session.language)
    .determinateWelcome
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition
      },
      {
        role: 'user',
        content: message.toString(),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    let responseProcessed: any = response.choices[0].message.content;
    
    const result: boolean = this.analyzeResponse(responseProcessed);
    return {
      condition,
      response: result,
    };
  }

  /**
   * Determines through the use of AI the category into which a given message or user query fits. 
   * If not determined, false will be returned as a result.
   * @param data 
   * @returns 
   */
  public async determineCategory(
    data: any
  ): Promise<IDetermineCategoryResponse> {
    const { categories: categoryList, message, session } = data;
    let categories: string = '[';
    categoryList.forEach((i: any) => {
      categories = categories + `"${i}", `;
    });
    categories += ']';
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determineCategory
          .replace(/{{categories}}/g, categories)
          .replace(/{{question}}/g, message)
      },
    ];
    const response: CreateChatCompletionResponse =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel,
        session,
      });
    let content: any = response.choices[0].message?.content;

    return this.analyzeResponseCategory(content, categoryList)
  }

  public async determineLanguage(data: any): Promise<string | boolean> {
    const {message, session} = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determineLanguage
          .replace(/{{text}}/g, message),
      }
    ];
    const response: CreateChatCompletionResponse =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel,
        session,
      });
      let content: any = response.choices[0].message?.content;
      console.log({userLanguage: content})
      const isLanguage = this.analyzeResponse(content)
      if(!isLanguage) return false
      return content
  }

  public async determinateGoodbye(data: any): Promise<string | boolean> {
    const {message, session, language}: {message: string, session: IAISession, language: string} = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determinateGoodbye
          .replace(/{{text}}/g, message)
          .replace(/{{language}}/g, language)
      }
    ];
    const response: CreateChatCompletionResponse =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel!,
        session,
      });
      let content: any = response.choices[0].message?.content;
      console.log({goodbyeResponse: content})
      const isGoodbye = this.analyzeResponse(content)
      if(!!!isGoodbye) return false
      return content
  }

  /**
   * Analyze the AI response to find the exact category found in the actual category listing. 
   * If it does not match, false is returned.
   * @param content Ai content response
   * @param categories list of categories available
   * @returns IDetermineCategoryResponse
   */
  private analyzeResponseCategory(
    content: string,
    categories: string[]
  ): IDetermineCategoryResponse {
    const hasFalse: boolean = /false|falso/i.test(content);
    if (hasFalse) {
      return {
        success: !hasFalse,
        category: null,
      };
    }
    let matchedCategory = null;
    for (const category of categories) {
      const synonyms = category.split(/ or | o /i);
      for (const synonym of synonyms) {
        if (new RegExp('\\b' + synonym.trim() + '\\b', 'i').test(content)) {
          matchedCategory = category;
          break;
        }
      }
      if (matchedCategory) break;
    }
    return {
      success: true,
      category: matchedCategory || null,
    };
  }

  public analyzeResponse(content: string): boolean {
    return !/false|falso/i.test(content);
  }
}
