import { AIConfigService } from './ai.config.service';
import { SessionDAO } from '../dao/session/session.dao';
import { CreateChatCompletionResponse } from 'openai';
import { IInputCompletionService } from './ai.interfaces';

export class AiChatCompletion extends AIConfigService {
  private _sessionDAO: SessionDAO = new SessionDAO();
  constructor() {
    super();
  }

  /**
   * Function responsible for interacting as an intermediary between the dupin reactor service and open ai. 
   * At the same time it sends messages to openai and returns its response updating 
   * the session with the tokens used at each moment.
   * @param data IInputCompletionService
   * @returns 
   */
  public async openAiChatCompletion(
    data: IInputCompletionService
  ): Promise<CreateChatCompletionResponse> {
    console.info('----- Usando el modelo: ', data.model, ' -----');
    console.log({ messagesToSend: data.messagesToSend })
    const response: any = await this._openai.createChatCompletion({
      model: data.model,
      messages: data.messagesToSend,
      temperature: 0.1,
      presence_penalty: 1,
      frequency_penalty: 1,
      stop: !!data.stopSequences ? data.stopSequences : []
    });
    
    if (response.data.model.toLowerCase().includes('gpt-4')) {
      await this._sessionDAO.update(data.session.sessionUuid, {
        gpt4: data.session.gpt4 + response.data.usage.total_tokens,
      });
    } else {
      await this._sessionDAO.update(data.session.sessionUuid, {
        gpt3: data.session.gpt3 + response.data.usage.total_tokens,
      });
    }
    const iaResponse: CreateChatCompletionResponse = response.data
    console.log({ iaResponse: iaResponse.choices[0].message?.content })
    return response.data;
  }
}
