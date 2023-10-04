import { AIConfigService } from './ai.config.service';
import { SessionDAO } from '../dao/session/session.dao';
import { type IInputCompletionService } from './ai.interfaces';
import { type ChatCompletion } from 'openai/resources/chat';

export class AiChatCompletion extends AIConfigService {
  private readonly _sessionDAO: SessionDAO = new SessionDAO();

  /**
   * Function responsible for interacting as an intermediary between the dupin reactor service and open ai.
   * At the same time it sends messages to openai and returns its response updating
   * the session with the tokens used at each moment.
   * @param data IInputCompletionService
   * @returns
   */
  public async openAiChatCompletion(
    data: IInputCompletionService
  ): Promise<ChatCompletion> {
    console.info('----- Usando el modelo: ', data.model, ' -----');
    console.log({ messagesToSend: data.messagesToSend });
    const response: ChatCompletion = await this._openai.chat.completions.create(
      {
        model: data.model,
        messages: data.messagesToSend,
        temperature: 0.1,
        presence_penalty: 1,
        frequency_penalty: 1,
        stop: data.stopSequences ? data.stopSequences : [],
      }
    );

    if (response.model.toLowerCase().includes('gpt-4')) {
      await this._sessionDAO.update(data.session.sessionUuid, {
        gpt4: data.session.gpt4 + (response?.usage?.total_tokens ?? 0),
      });
    } else {
      await this._sessionDAO.update(data.session.sessionUuid, {
        gpt3: data.session.gpt3 + (response?.usage?.total_tokens ?? 0),
      });
    }
    console.log({ iaResponse: response.choices[0].message?.content });
    return response;
  }
}
