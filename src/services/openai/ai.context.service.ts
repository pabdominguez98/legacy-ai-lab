import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses } from './ai.interfaces';

export class AIContextService extends AIConfigService {
  constructor() {
    super();
  }

  public async getResponseWoCat(data: any): Promise<IContextResponses> {
    const { companyName, agentName, userQA } = data;
    const condition: string =
      '\nI am ' +
      agentName +
      ', I work for the company ' +
      companyName +
      ' my work is to answer the question if i can find the answer inside the previous conversation.' +
      `\nI will allways respect the user language` +
      '\nI will answer with a "False" if i have not the specific information that we need to answer. For example if the user is asking for some internal operation in the company';

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      {
        role: 'user',
        content: `Avoid to say "Hi" if is already in the conversation.\n${userQA}`,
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
    const { companyName, agentName, userQA } = data;
    const condition: string =
      '\nI am ' +
      agentName +
      ', I work for the company ' +
      companyName +
      ' my work is to answer the question if i can find the answer iside the previous conversation.';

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
    const { agentName, companyName, message } = data;
    console.log(agentName, companyName, message);
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: `You are ${agentName}, assistant from ${companyName}. You received this first user message: ${message}. You just need to answer with a simple welcome or greeting and respecting the user language`,
      },
      {
        role: 'user',
        content:
          `You are ${agentName}, assistant from ${companyName}. You received this first user message: ${message}. Use the message only to detect the language.` +
          `\nAnswer me only with a greeting and say that you are ${agentName} in the same user language.`,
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
