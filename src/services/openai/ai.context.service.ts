import { ICompany } from '@dupin/dupin-knex';
import { IAISession } from '@dupin/mongoose';
import {
  type ChatCompletion,
  type ChatCompletionMessage,
} from 'openai/resources/chat';
import { parseAIResponseThinking } from '../prompts/parsers';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import { type IContextResponses } from './ai.interfaces';

export class AIContextService {
  private readonly _langContent: PromptService = new PromptService();
  private readonly _openAiChatCompletion: AiChatCompletion;


  constructor(customApiKey: string | null) {
    this._openAiChatCompletion = new AiChatCompletion(customApiKey);
  }
  public async getAwaitDerivationResponse(
    data: any
  ): Promise<IContextResponses> {
    const { companyName, session } = data;
    const condition: string = this._langContent
      .getConPrompts(session.language)
      .getAwaitAgentResponse.replace(/{{companyName}}/g, companyName);
    const messagesToSend: ChatCompletionMessage[] = [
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

  public async getResponseWoCat(data: {
    session: IAISession;
    conversationDataSet: ChatCompletionMessage[];
    companyMetadataString: string;
    company: ICompany;
    lastMessage: string;
  }): Promise<IContextResponses> {
    const {
      session,
      conversationDataSet,
      companyMetadataString,
      company,
      lastMessage,
    } = data;
    const condition: string = this._langContent.getChatPrompts(
      session.language
    ).postProcessInstruction;
    const formattedDate = new Date().toLocaleDateString('en-US');
    console.info('InputMessage: ' + lastMessage);
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: condition
          .replace(/{{companyMetadataString}}/g, companyMetadataString)
          .replace(/{{question}}/g, lastMessage)
          .replace(/{{date}}/g, formattedDate)
          .replace(
            /{{history}}/g,
            conversationDataSet
              .map((item: any) => {
                const content = item.content as string;
                return `${item.role}: ${content}`;
              })
              .join('\n')
          )
          .replace(/{{agentName}}/g, company.aiAgentName!)
          .replace(/{{companyName}}/g, company.name!),
      },
    ];
    const response: any = await this._openAiChatCompletion.openAiChatCompletion(
      {
        messagesToSend,
        model: session.sessionAiModel!,
        session,
      }
    );
    const { response: aiResponse } = parseAIResponseThinking(
      response.choices[0].message.content
    );
    return {
      condition,
      response: aiResponse ?? 'false',
    };
  }

  public async getWelcomeMessage(data: {
    company: ICompany,
    message: string,
    session: IAISession
  }): Promise<IContextResponses> {
    const { company, message, session } = data;
    const { aiAgentName, name } = company;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessage_system.replace(/{{companyName}}/g, name!)
          .replace(/{{agentName}}/g, aiAgentName!)
          .replace(/{{message}}/g, message),
      },
    ];
    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel!,
        session,
      });
    const completion = response.choices[0].message?.content;
    if (completion?.includes('{') && completion.includes('}')) {
      return JSON.parse(completion);
    }
    return {
      condition: 'No condition',
      response: false,
    };
  }

  public async getWelcomeMessageWithCat(data: {
    company: ICompany,
    session: IAISession,
    language: string
  }): Promise<IContextResponses> {
    const { company, session, language } = data;
    const { name: companyName, aiAgentName: agentName } = company
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessageWithCategory.replace(
            /{{companyName}}/g,
            companyName!
          )
          .replace(/{{agentName}}/g, agentName!)
          .replace(/{{language}}/g, language),
      },
    ];
    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel!,
        session,
        stopSequences: ['.', '¿'],
      });
    const completion = response.choices[0].message?.content;

    return {
      condition: 'No condition',
      response: completion ?? false,
    };
  }
}
