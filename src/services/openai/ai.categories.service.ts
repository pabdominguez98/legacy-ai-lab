import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses, IDetermineCategoryResponse } from './ai.interfaces';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';

export class AICategoryService extends AIConfigService {
  private _langContent: PromptService = new PromptService();
  private _openAiChatCompletion: AiChatCompletion = new AiChatCompletion();
  constructor() {
    super();
  }

  public async getDataSetQuestions(data: any): Promise<string[] | boolean> {
    const { availableQuestions, contextCuestion, session } = data;
    console.log('getDataSetQuestions: ', session.sessionUuid);

    let questions: string = '';
    availableQuestions.forEach((i: any) => {
      questions = `${questions},${i}`;
    });
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .getDatasetQuestions // dataset questions language auto selected
          .replace('{{questions}}', questions)
          .replace('{{contextCuestion}}', contextCuestion),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyseResponseQuestion(responseProcessed, availableQuestions);
  }

  public async determinateWelcome(data: any): Promise<IContextResponses> {
    const { message, session } = data;
    console.log('determinateWelcome()', session.sessionUuid);

    const condition: string = this._langContent.getCategoryPrompts(
      session.language
    ).isGreeting; // is greeting language auto selected
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determinateWelcome // wellcome language auto selected
          .replace('{{message}}', message),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    const result: boolean = this.analyzeResponse(responseProcessed);
    return {
      condition,
      response: result,
    };
  }

  public async determineCategory(
    data: any
  ): Promise<IDetermineCategoryResponse> {
    const { categories, message, session } = data;
    console.log('determineCategory()', session.sessionUuid);
    let options: string = '';
    categories.forEach((i: any) => {
      options = options + `${i}, `;
    });
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getCategoryPrompts(session.language)
          .determineCategory // category language auto selected
          .replace('{{options}}', options)
          .replace('{{message}}', message),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponseCategory(responseProcessed, categories);
  }

  private analyseResponseQuestion(
    response: string,
    questionArray: string[]
  ): boolean | string[] {
    const falseRegex = /\bfalse\b/i;
    const allRegex = /\b(all|todas)\b/i;
    if (falseRegex.test(response)) {
      return false;
    } else if (allRegex.test(response)) {
      return questionArray;
    } else {
      let matchedQuestions: string[] = [];
      for (let i = 0; i < questionArray.length; i++) {
        let questionRegex = new RegExp('\\b' + questionArray[i] + '\\b', 'i');
        if (questionRegex.test(response)) {
          matchedQuestions.push(questionArray[i]);
        }
      }
      return matchedQuestions;
    }
  }

  private analyzeResponseCategory(
    content: string,
    categories: string[]
  ): IDetermineCategoryResponse {
    const hasFalse: boolean = /false/i.test(content);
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
