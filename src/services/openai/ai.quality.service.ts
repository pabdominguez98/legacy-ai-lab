import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';

export class AIQualityService extends AIConfigService {
  constructor() {
    super();
  }

  public async responseQualityTest(data: any): Promise<boolean> {
    const { condition, userQuestion, assistantResponse } = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
        content:
          'I will answer "true" if the next user assistant interaction is according to the next condition:' +
          '\n' +
          condition +
          '\nOtherwise i will answer "false"',
      },
      {
        role: 'assistant',
        content: `User question: ${userQuestion}, then i answered: ${assistantResponse}`,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async welcomeQualityTest(data: any): Promise<boolean> {
    const { condition, userQuestion, assistantResponse } = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content:
          'I will answer "true" if the next user assistant interaction is according to the next condition:' +
          '\n' +
          condition +
          '\nOtherwise i will answer "false"',
      },
      {
        role: 'assistant',
        content: `User question: ${userQuestion}, then i answered: ${assistantResponse}. Is that really a greeting?`,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async qualityTest(data: any): Promise<boolean> {
    const { condition, assistantResponse } = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
        content:
          'I will answer "true" if the next agent response is according to the next condition:' +
          '\n' +
          condition +
          '\nOtherwise i will answer "false"',
      },
      {
        role: 'assistant',
        content: assistantResponse,
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    const responseProcessed: string = response.data.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  private analyzeResponse(content: string): boolean {
    const hasTrue: boolean = /true/i.test(content);
    const hasFalse: boolean = /false/i.test(content);
    const hasFalso: boolean = /Falso/i.test(content);
    return hasTrue || !hasFalse || !hasFalso;
  }
}
