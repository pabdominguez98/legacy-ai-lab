import { IAISession } from '@dupin/mongoose';
import {
  type ChatCompletion,
  type ChatCompletionMessage,
} from 'openai/resources/chat';
import { parseAIResponseThinking } from '../prompts/parsers';
import { PromptService } from '../prompts/prompts.services';
import { AiChatCompletion } from './ai.chat.completion.service';
import { AIConfigService } from './ai.config.service';
import { type IContextResponses } from './ai.interfaces';

export class AIContextService extends AIConfigService {
  private readonly _langContent: PromptService = new PromptService();
  private readonly _openAiChatCompletion: AiChatCompletion =
    new AiChatCompletion();

  public async getAwaitDerivationResponse(data: {
    companyName: string;
    session: IAISession;
    customOpenAiKey: string;
  }): Promise<IContextResponses> {
    const { companyName, session, customOpenAiKey } = data;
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
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
      }
    );
    return {
      condition,
      response: response.choices[0].message.content,
    };
  }

  public async getResponseWoCat(data: {
    instruction: string;
    session: IAISession;
    conversationDataSet: ChatCompletionMessage[];
    userLanguage: string;
    companyMetadataString: string;
    customOpenAiKey: string;
  }): Promise<IContextResponses> {
    const {
      instruction,
      session,
      conversationDataSet,
      userLanguage,
      companyMetadataString,
      customOpenAiKey,
    } = data;
    const condition: string = this._langContent.getChatPrompts(
      session.language
    ).postProcessInstruction;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'system',
        content: instruction,
      },
      {
        role: 'user',
        content: condition
          .replace(/{{language}}/g, userLanguage)
          .replace(/{{companyMetadataString}}/g, companyMetadataString)
          .replace(
            /{{message}}/g,
            conversationDataSet[conversationDataSet.length - 1]
              .content as string
          )
          .replace(
            /{{history}}/g,
            conversationDataSet
              .map((item: ChatCompletionMessage) => {
                const content = item.content as string;
                return `${item.role}: ${content}`;
              })
              .join('\n')
          ),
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
    const { response: aiResponse } = parseAIResponseThinking(
      response.choices[0].message.content
    );
    return {
      condition,
      response: aiResponse ?? 'false',
    };
  }

  public async getWelcomeMessage(data: {
    customOpenAiKey: string;
    message: string;
    aiAgentName: string;
    companyName: string;
    session: IAISession;
  }): Promise<IContextResponses> {
    const { aiAgentName, companyName, message, session, customOpenAiKey } =
      data;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessage_system.replace(/{{companyName}}/g, companyName)
          .replace(/{{agentName}}/g, aiAgentName)
          .replace(/{{message}}/g, message),
      },
    ];
    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        customOpenAiKey,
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
    session: IAISession;
    language: string;
    aiAgentName: string;
    companyName: string;
    customOpenAiKey: string;
  }): Promise<IContextResponses> {
    const { session, language, customOpenAiKey, companyName, aiAgentName } =
      data;
    const messagesToSend: ChatCompletionMessage[] = [
      {
        role: 'user',
        content: this._langContent
          .getConPrompts(session.language)
          .getWelcomeMessageWithCategory.replace(
            /{{companyName}}/g,
            companyName
          )
          .replace(/{{agentName}}/g, aiAgentName)
          .replace(/{{language}}/g, language),
      },
    ];
    const response: ChatCompletion =
      await this._openAiChatCompletion.openAiChatCompletion({
        messagesToSend,
        model: session.sessionAiModel as string,
        session,
        stopSequences: ['.', '¿'],
        customOpenAiKey,
      });
    const completion = response.choices[0].message?.content;

    return {
      condition: 'No condition',
      response: completion ?? false,
    };
  }
}
