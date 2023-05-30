import { ChatCompletionRequestMessage } from 'openai';
import { AIConfigService } from './ai.config.service';
import { IContextResponses } from './ai.interfaces';

export class AIContextService extends AIConfigService {
  constructor() {
    super();
  }

  public async getResponse(data: any): Promise<IContextResponses> {
    const { companyName, agentName, companyQA, userQA } = data;
    const condition: string =
      'I WILL ANSWER "FALSE" IF I I HAVE NOT THE INFORMATION THAT THE USER IS ASKING ME!!' +
      '\nI am ' +
      agentName +
      ', I work for the company ' +
      companyName +
      ' my work is to answer the question if i can find the answer iside the previous conversation.' +
      '\nIf i determine that i can not still answering, i just will answer with the word "False".' +
      '\nI need to remmember that i can not provide information outside the conversation historial. If there is dobuts, then i answer "False"' +
      '\nI will respond "false" if I do not possess the information the user is asking for. Also, I will answer "false" if the user is lodging a complaint, making a claim, issuing a request, discussing payments, or asking to speak with an advisor'

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'assistant',
        content: condition,
      },
      ...companyQA,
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
