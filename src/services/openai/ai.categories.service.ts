import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';

export class AICategoryService extends AIConfigService {
  constructor() {
    super();
  }

  public async determinateWelcome(data: any): Promise<boolean> {
    const { message } = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
        content:
          'I will answer "true" if the user message is a greeting or something similar. Otherwise i will answer "false"',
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
    return this.analyzeResponse(responseProcessed);
  }

  private analyzeResponse(content: string): boolean {
    const hasTrue: boolean = /true/i.test(content);
    const hasFalse: boolean = /false/i.test(content);
    return hasTrue || !hasFalse;
  }
}
