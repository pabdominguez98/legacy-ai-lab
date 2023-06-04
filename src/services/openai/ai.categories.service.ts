import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses, IDetermineCategoryResponse } from './ai.interfaces';

export class AICategoryService extends AIConfigService {
  constructor() {
    super();
  }

  public async getDataSetQuestions(data: any): Promise<string[] | boolean> {
    const { availableQuestions, contextCuestion } = data;
    let questions: string = '';
    availableQuestions.forEach((i: any) => {
      questions = `${questions},${i}`;
    });
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content:
          `Which one or more of the next possible questions: ${questions} matches with the next user questions?: ${contextCuestion}?. (Answer me with the exact questions like i sent)` +
          `\nin case of no one answer me "False"`,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    return this.analyseResponseQuestion(
      response.data.choices[0].message.content,
      availableQuestions
    );
  }

  public async determinateWelcome(data: any): Promise<IContextResponses> {
    const { message } = data;
    const condition: string =
      "If the user message is a Greeting i will Answer 'True', otherwise i will answer 'False'";
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: `Answer "True" if these message or messages only Greeting: "${message}", otherwise answer "False". If you see that the message ask for the person is answering, but no more different questions, answer "True" too`,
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
    console.log(message);
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content:
          `Which of these categories: ${options} can fit with the next message or messages ${message}?. Answer exactly how the categories list are written in the example` +
          `\nAnswer "False" if there are not matches. And answer "False" if you detect that one of the messages are a requirement besides simple information` +
          `\nIf you can just return the category exactly writen as i sent. Better`,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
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
    const hasFalse: boolean = /false/i.test(content);
    return !hasFalse;
  }
}
