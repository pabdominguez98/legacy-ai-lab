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
      ' my work is to answer the question if i can find the answer inside the previous conversation.'+
      'I will answer with a "False" if i have not the specific information that we need to answer. For example if the user is asking for some internal operation in the company';

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: condition,
      },
      {
        role: 'user',
        content: userQA,
      }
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
    console.log(agentName, companyName, message)
    const condition: string =
      'Hello! I am an assistant from ' +
      companyName +
      '. Whenever I receive a greeting or asked how I am, I will respond by welcoming you to ' +
      companyName +
      ' and courteously offering my help. My name is ' +
      agentName;
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content:
          `Use the next message or messages ONLY to determinate the language: "${message}", then answer only a greeting message as ${agentName} from the company ${companyName} respecting that language.`+
          `DONT provide any extra information. Only the greeting message. NEVER say that you are an virtual assistant. If is needed just say that you are ${agentName} from ${companyName}. Be kind and friendly. 
          for example: "Hello! Thank you for comunicate with ${companyName} I am ${agentName}, how can i help you today"`,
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
