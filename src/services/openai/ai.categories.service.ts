import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses, IDetermineCategoryResponse } from './ai.interfaces';

export class AICategoryService extends AIConfigService {
  constructor() {
    super();
  }

  public async determinateWelcome(data: any): Promise<IContextResponses> {
    const { message } = data;
    const condition: string =
      "If the user message is a Greeting i will Answer 'True', otherwise i will answer 'False'";
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      {
        role: 'user',
        content: message,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
    const result: boolean = this.analyzeResponse(responseProcessed);
    return {
      condition,
      response: result,
    };
  }

  public async determineCategory(
    data: any
  ): Promise<IDetermineCategoryResponse> {
    const { categories, message } = data;
    let options: string = '';
    categories.forEach((i: any) => {
      options = options + `${i}, `;
    });
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
        content:
          'I will determine if the user answer fit in some of these categories: ' +
          options +
          ',\nIf i consider that the answer is "No", i just will return "false"',
      },
      {
        role: 'user',
        content: message,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
    return this.analyzeResponseCategory(responseProcessed, categories);
  }

  private analyzeResponseCategory(
    content: string,
    categories: string[]
  ): IDetermineCategoryResponse {
    console.log(content);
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

  private analyzeResponse(content: string): boolean {
    const hasTrue: boolean = /true/i.test(content);
    const hasFalse: boolean = /false/i.test(content);
    return hasTrue || !hasFalse;
  }
}
