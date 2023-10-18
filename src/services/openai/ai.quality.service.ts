import { type IAISession } from '@dupin/mongoose';
import { type ChatCompletionMessage } from 'openai/resources/chat';
import { AiChatCompletion } from './ai.chat.completion.service';
import { AIConfigService } from './ai.config.service';

export class AIQualityService extends AIConfigService {
  private readonly _openAiChatCompletion: AiChatCompletion =
    new AiChatCompletion();

  public async responseQualityTest(data: {
    condition: string;
    userQuestion: string;
    assistantResponse: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<boolean> {
    const {
      condition,
      userQuestion,
      assistantResponse,
      session,
      customOpenAiKey,
    } = data;
    const messagesToSend: ChatCompletionMessage[] = [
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
    if (session.sessionAiModel === undefined)
      throw new Error('Session model is undefined');

    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async welcomeQualityTest(data: {
    condition: string;
    userQuestion: string;
    assistantResponse: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<boolean> {
    const {
      condition,
      userQuestion,
      assistantResponse,
      session,
      customOpenAiKey,
    } = data;

    const messagesToSend: ChatCompletionMessage[] = [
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

    if (session.sessionAiModel === undefined)
      throw new Error('Session model is undefined');

    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public async qualityTest(data: {
    condition: string;
    assistantResponse: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<boolean> {
    const { condition, assistantResponse, session, customOpenAiKey } = data;

    const messagesToSend: ChatCompletionMessage[] = [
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
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      }
    );
    const responseProcessed: string = response.choices[0].message.content;
    return this.analyzeResponse(responseProcessed);
  }

  public analyzeResponse(content: string): boolean {
    return !/false|falso/i.test(content);
  }
}
