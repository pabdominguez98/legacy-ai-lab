import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses } from './ai.interfaces';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';

export class AIContextService extends AIConfigService {
  private _langContent: PromptService = new PromptService();
  private _openAiChatCompletion: AiChatCompletion = new AiChatCompletion();
  constructor() {
    super();
  }

  public async getResponseWoCat(data: any): Promise<IContextResponses> {
    const { companyName, agentName, userQA, session } = data;
    console.log('getResponseWoCat(): ', session.sessionUuid);
    const condition: string = this._langContent
      .getConPrompts(session.language)
      .getResponseWoCat // response without category (system) language auto selected
      .replace('{{companyName}}', companyName)
      .replace('{{agentName}}', agentName);

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .avoidHello // avoid hello language auto selected
          .replace('{{userQA}}', userQA),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        condition,
        model: session.sessionAiModel,
        session,
      }
    );
    return {
      condition,
      response: response.choices[0].message.content,
    };
  }

  public async getResponse(data: any): Promise<IContextResponses> {
    const { companyName, agentName, userQA, session } = data;
    console.log('getResponse(): ', session.sessionUuid);
    const condition: string = this._langContent
      .getConPrompts(session.language)
      .getResponse // response language auto selected
      .replace('{{companyName}}', companyName)
      .replace('{{agentName}}', agentName);

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      ...userQA,
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        condition,
        model: session.sessionAiModel,
        session,
      }
    );
    return {
      condition,
      response: response.choices[0].message.content,
    };
  }

  public async getWelcomeMessage(data: any): Promise<IContextResponses> {
    const { agentName, companyName, message, session } = data;
    console.log('getWelcomeMessage(): ', session.sessionUuid);

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessage_system // wellcome message system language auto selected
          .replace('{{companyName}}', companyName)
          .replace('{{agentName}}', agentName)
          .replace('{{message}}', message),
      },
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessage_user // wellcome message user language auto selected
          .replace('{{companyName}}', companyName)
          .replace('{{agentName}}', agentName),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    return {
      condition: 'No condition',
      response: response.choices[0].message.content,
    };
  }
}
