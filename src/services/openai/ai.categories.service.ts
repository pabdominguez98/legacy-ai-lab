import {
  type ChatCompletionMessage,
  type ChatCompletion,
} from 'openai/resources/chat';
import { AIConfigService } from './ai.config.service';
import {
  type IContextResponses,
  type IRequestDataSetQuestion,
  type SelectedQuestions,
} from './ai.interfaces';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import { type IAISession } from '@dupin/mongoose';

export class AICategoryService extends AIConfigService {
  private readonly _langContent: PromptService = new PromptService();
  private readonly _openAiChatCompletion: AiChatCompletion =
    new AiChatCompletion();

  public async getDataSetQuestions(
    data: IRequestDataSetQuestion
  ): Promise<SelectedQuestions> {
    const { availableQuestions, contextCuestion, session } = data;
    let questions: string = '';
    availableQuestions.forEach((i: string) => {
      questions = `${questions},${i}`;
    });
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
      });
    const message: string | null = response.choices[0].message?.content;
    let responseProcessed: any;
    responseProcessed = message;
    if (message?.includes('{') && message?.includes('}')) {
      responseProcessed = JSON.parse(message);
      if (responseProcessed.questions.length === 0) return false;
      return responseProcessed.questions;
    }

    return this.analyzeResponse(responseProcessed);
  }

  public async determinateWelcome(data: any): Promise<IContextResponses> {
    const { message, session } = data;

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
        model: session.sessionAiModel,
        session,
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

  public async determineLanguage(data: any): Promise<string | boolean> {
    const { message, session } = data;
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
        model: session.sessionAiModel,
        session,
      });
    const content: any = response.choices[0].message?.content;
    console.log({ userLanguage: content });
    const isLanguage = this.analyzeResponse(content);
    if (!isLanguage) return false;
    return content;
  }

  public async determinateGoodbye(data: any): Promise<string | boolean> {
    const {
      message,
      session,
      language,
    }: { message: string; session: IAISession; language: string } = data;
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
