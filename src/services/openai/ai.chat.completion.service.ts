import { AIConfigService } from './ai.config.service';
import { SessionDAO } from '../dao/session/session.dao';

export class AiChatCompletion extends AIConfigService {
  private _sessionDAO: SessionDAO = new SessionDAO();
  constructor() {
    super();
  }

  public async openAiChatCompletion(data: any): Promise<any> {
    console.info('----- Usando el modelo: ', data.model, ' -----');

    const response: any = await this._openai.createChatCompletion({
      model: data.model,
      messages: data.messagesToSend,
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
    return response.data;
  }
}
