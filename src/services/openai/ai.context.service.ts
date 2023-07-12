import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses } from './ai.interfaces';
import { PromptService } from '../prompts/prompts.services';

export class AIContextService extends AIConfigService {
  private _langContent: PromptService = new PromptService();
  constructor() {
    super();
  }

  public async getResponseWoCat(data: any): Promise<IContextResponses> {
    const { companyName, agentName, userQA, language } = data;
    const condition: string = this._langContent
      .getConPrompts(language)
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
          .getConPrompts(language)
          .avoidHello // avoid hello language auto selected
          .replace('{{userQA}}', userQA),
      },
    ];
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    return {
      condition,
      response: response.data.choices[0].message.content,
    };
  }

  public async getResponse(data: any): Promise<IContextResponses> {
    const { companyName, agentName, userQA, language } = data;
    const condition: string = this._langContent
      .getConPrompts(language)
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
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    return {
      condition,
      response: response.data.choices[0].message.content,
    };
  }

  public async getWelcomeMessage(data: any): Promise<IContextResponses> {
    const { agentName, companyName, message, language } = data;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: this._langContent
          .getConPrompts(language)
          .getWelcomeMessage_system // wellcome message system language auto selected
          .replace('{{companyName}}', companyName)
          .replace('{{agentName}}', agentName)
          .replace('{{message}}', message),
      },
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(language)
          .getWelcomeMessage_user // wellcome message user language auto selected
          .replace('{{companyName}}', companyName)
          .replace('{{agentName}}', agentName),
      },
    ];   
    const response: any = await this._openai.createChatCompletion({
      model: `${this.OPEN_API_MODEL}`,
      messages: messagesToSend,
    });
    return {
      condition: 'No condition',
      response: response.data.choices[0].message.content,
    };
  }
}
