import { ChatCompletionRequestMessage, CreateChatCompletionResponse } from 'openai';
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

  public async getAwaitDerivationResponse(data: any): Promise<IContextResponses> {
    const { companyName, session } =
      data;
    const condition: string = this._langContent
      .getConPrompts(session.language)
      .getAwaitAgentResponse
      .replace(/{{companyName}}/g, companyName)
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: condition,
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
      condition,
      response: response.choices[0].message.content,
    };
  }

  public async getResponseWoCat(data: any): Promise<IContextResponses> {
    const { company: _company, instruction, session, conversationDataSet, userLanguage, companyMetadataString, } =
      data;
    const condition: string = this._langContent
      .getChatPrompts(session.language)
      .postProcessInstruction
    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'system',
        content: instruction,
      },
      {
        role: 'user',
        content: condition
          .replace(/{{language}}/g, userLanguage)
          .replace(/{{companyMetadataString}}/g, companyMetadataString)
          .replace(/{{message}}/g, conversationDataSet[conversationDataSet.length - 1].content)
          .replace(/{{history}}/g, conversationDataSet.map((item: ChatCompletionRequestMessage) => {
            return `${item.role}: ${item.content}`
          }).join('\n')),
      }
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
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

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessage_system
          .replace(/{{companyName}}/g, companyName)
          .replace(/{{agentName}}/g, agentName)
          .replace(/{{message}}/g, message),
      }
    ];
    const response: CreateChatCompletionResponse = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
      }
    );
    const completion = response.choices[0].message?.content
    if (completion?.includes('{') && completion.includes('}')) {
      return JSON.parse(completion)
    }
    return {
      condition: 'No condition',
      response: false,
    };
  }
  public async getWelcomeMessageWithCat(data: any): Promise<IContextResponses> {
    const { agentName, companyName, session, language } = data;

    const messagesToSend: ChatCompletionRequestMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessageWithCategory
          .replace(/{{companyName}}/g, companyName)
          .replace(/{{agentName}}/g, agentName)
          .replace(/{{language}}/g, language),
      }
    ];
    const response: CreateChatCompletionResponse = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel,
        session,
        stopSequences: ['.', '¿']
      }
    );
    const completion = response.choices[0].message?.content
   
    return {
      condition: 'No condition',
      response: completion || false,
    };
  }
}
