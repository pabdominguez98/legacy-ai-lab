import { IAICategory, type IAISession } from '@dupin/mongoose';
import {
  type ChatCompletion,
  type ChatCompletionMessage,
} from 'openai/resources/chat';
import { parseAIResponseQuestions } from '../prompts/parsers';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import {
  type IContextResponses,
  type IRequestDataSetQuestion,
  type SelectedQuestions,
} from './ai.interfaces';

export class AICategoryService {
  private readonly _langContent: PromptService = new PromptService();
  private readonly _openAiChatCompletion: AiChatCompletion;

  constructor(customApiKey: string | null) {
    this._openAiChatCompletion = new AiChatCompletion(customApiKey)
  }

  public async getDataSetQuestions(
    data: IRequestDataSetQuestion
  ): Promise<SelectedQuestions> {
    const { availableQuestions, contextCuestion, session } = data;
    let questions: string = '';
    questions = JSON.stringify(availableQuestions);
    const prompt = this._langContent
      .getCategoryPrompts(session.language)
      .getDatasetQuestions.replace(/{{questions}}/g, questions)
      .replace(/{{userQuestion}}/g, contextCuestion.toString());
    console.log({ prompt });
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: prompt,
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
    try {
      const { questions, reasoning } =
        parseAIResponseQuestions(responseProcessed);
      console.log({ questions, reasoning });
      if (!questions) {
        return false;
      }
      return questions;
    } catch (err) {
      return false;
    }
  }

  public async determinateWelcome(data: {
    message: string;
    session: IAISession;
  }): Promise<IContextResponses> {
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
        model: session.sessionAiModel!,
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

  public async determineLanguage(data: {
    message: string;
    session: IAISession;
  }): Promise<string | boolean> {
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
        model: session.sessionAiModel!,
        session,
      });
    const content: any = response.choices[0].message?.content;
    const isLanguage = this.analyzeResponse(content);
    if (!isLanguage) return false;
    return content;
  }

  public async determinateGoodbye(data: {
    message: string;
    session: IAISession;
    language: string;
  }): Promise<string | boolean> {
    const { message, session, language } = data;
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
    const isGoodbye = this.analyzeResponse(content);
    if (!isGoodbye) return false;
    return content;
  }

  /**
   * Analyze the AI response to find the exact category found in the actual category listing.
   * If it does not match, false is returned.
   * @param content Ai content response
   * @param categories list of categories available
   * @returns IAICategory | null
   */

  public analyzeResponse(content: string): boolean {
    return !/false|falso/i.test(content);
  }

  public async getCategoryKeywords(
    listCategories: IAICategory[]
  ): Promise<string[]> {
    const categoryKeywords: string[] = listCategories.map(
      (i: any) => i.keyword
    );
    return categoryKeywords;
  }
}
