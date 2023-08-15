import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { AiChatCompletion } from './ai.chat.completion.service';

export class AIQualityService extends AIConfigService {
  private _openAiChatCompletion: AiChatCompletion = new AiChatCompletion();

  constructor() {
    super();
  }

  public async responseQualityTest(data: any): Promise<boolean> {
    const { condition, userQuestion, assistantResponse, session } = data;
    console.log('responseQualityTest: ', session.sessionUuid);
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
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async welcomeQualityTest(data: any): Promise<boolean> {
    const { condition, userQuestion, assistantResponse, session } = data;
    console.log('welcomeQualityTest: ', session.sessionUuid);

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
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async qualityTest(data: any): Promise<boolean> {
    const { condition, assistantResponse, session } = data;
    console.log('qualityTest: ', session.sessionUuid);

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
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public analyzeResponse(content: string): boolean {
    return !/false|falso/i.test(content);
}
}
