import { type IAISession } from '@dupin/mongoose';
import {
  type ChatCompletion,
  type ChatCompletionMessage,
} from 'openai/resources/chat';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import { AIConfigService } from './ai.config.service';
import {
  type IContextResponses,
  type IRequestDataSetQuestion,
  type SelectedQuestions,
} from './ai.interfaces';

export class AICategoryService extends AIConfigService {
  private readonly _langContent: PromptService = new PromptService();
  private readonly _openAiChatCompletion: AiChatCompletion =
    new AiChatCompletion();

  public async getDataSetQuestions(
    data: IRequestDataSetQuestion
  ): Promise<SelectedQuestions> {
    const { availableQuestions, contextCuestion, session, customOpenAiKey } =
      data;
    let questions: string = '';
    questions = JSON.stringify(availableQuestions);
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'system',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .getDatasetQuestions.replace(/{{questions}}/g, questions),
      },
      {
        role: 'user',
        content: contextCuestion.toString(),
      },
    ];
    if (session.sessionAiModel === undefined)
      throw new Error('Session model is undefined');

    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      });
    const message: string | null = response.choices[0].message?.content;
    let responseProcessed: any;
    responseProcessed = message;

    try {
      responseProcessed = JSON.parse(responseProcessed);
    } catch (err) {
      return false;
    }

    return this.analyzeResponse(responseProcessed) ? responseProcessed : false;
  }

  public async determinateWelcome(data: {
    message: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<IContextResponses> {
    const { message, session, customOpenAiKey } = data;

    const condition = this._langContent.getCategoryPrompts(
      session.language
    ).determinateWelcome;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      {
        role: 'user',
        content: message.toString(),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel!,
        session,
        customOpenAiKey,
      }
    );
    const responseProcessed: any = response.choices[0].message.content;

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

  public async determineLanguage(data: {
    message: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<string | boolean> {
    const { message, session, customOpenAiKey } = data;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determineLanguage.replace(/{{text}}/g, message),
      },
    ];
    if (session.sessionAiModel === undefined)
      throw new Error('Session model is undefined');

    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel!,
        session,
        customOpenAiKey,
      });
    const content: any = response.choices[0].message?.content;
    console.log({ userLanguage: content });
    const isLanguage = this.analyzeResponse(content);
    if (!isLanguage) return false;
    return content;
  }

  public async determinateGoodbye(data: {
    message: string;
    session: IAISession;
    language: string;
    customOpenAiKey: string;
  }): Promise<string | boolean> {
    const { message, session, language, customOpenAiKey } = data;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determinateGoodbye.replace(/{{text}}/g, message)
          .replace(/{{language}}/g, language),
      },
    ];
    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      });
    const content: any = response.choices[0].message?.content;
    console.log({ goodbyeResponse: content });
    const isGoodbye = this.analyzeResponse(content);
    if (!isGoodbye) return false;
    return content;
  }

  /**
   * Analyze the AI response to find the exact category found in the actual category listing.
   * If it does not match, false is returned.
   * @param content Ai content response
   * @param categories list of categories available
   * @returns IDetermineCategoryResponse
   */

  public analyzeResponse(content: string): boolean {
    return !/false|falso/i.test(content);
  }
}
