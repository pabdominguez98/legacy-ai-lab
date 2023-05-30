import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses } from './ai.interfaces';

export class AIContextService extends AIConfigService {
  constructor() {
    super();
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
    const condition: string =
      'Hello! I am an assistant from ' +
      companyName +
      '. Whenever I receive a greeting or asked how I am, I will respond by welcoming you to ' +
      companyName +
      ' and courteously offering my help. My name is ' +
      agentName +
      '. If they ask me for emotions, I just will responde fine or good. I will also respect the user language' +
      '\nUnder no circumstances will I respond that I am an AI or a language model.' +
      '\n I WILL NEVER PROVIDE INFORMATION THAT I AM NOT SURE';
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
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
    return {
      condition,
      response: response.data.choices[0].message.content,
    };
  }
}
