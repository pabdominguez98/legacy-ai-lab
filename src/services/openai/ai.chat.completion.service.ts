import { type ChatCompletion } from 'openai/resources/chat';
import { AIPriceService } from '../../common/utils/ai.utils';
import { SessionDAO } from '../dao/session/session.dao';
import { AIConfigService } from './ai.config.service';
import { type IInputCompletionService } from './ai.interfaces';

export class AiChatCompletion extends AIConfigService {

  constructor(customApiKey: string | null) {
    super(customApiKey)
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
  ): Promise<ChatCompletion> {
    let model = data.model ?? process.env.OPEN_API_MODEL
    if(!data.model) {
      data.model = model
    }
    console.info('----- Usando el modelo: ', model, ' -----');
    const stopSequences = data.stopSequences ? data.stopSequences : [];
    const response: ChatCompletion = await this._openai.chat.completions.create(
      {
        model: model,
        messages: data.messagesToSend,
        temperature: 0,
        stop: [...stopSequences, '<ASSIGN_ANOTHER_AGENT>'],
      }
    );

    const completionTokens = response.usage?.completion_tokens;
    const promptTokens = response.usage?.prompt_tokens;
    const aiPriceService = new AIPriceService();
    const { finalPrice } = aiPriceService.calculatePriceToken(
      promptTokens ?? 0,
      completionTokens ?? 0,
      data.model,
      this.isCustomKey
    );
    const _sessionDAO = new SessionDAO();
    if (response.model.toLowerCase().includes('gpt-4')) {
      await _sessionDAO.update(data.session.sessionUuid, {
        gpt4: data.session.gpt4 + (response?.usage?.total_tokens ?? 0),
        totalPrice: data.session?.totalPrice! + finalPrice,
      });
    } else {
      await _sessionDAO.update(data.session.sessionUuid, {
        gpt3: data.session.gpt3 + (response?.usage?.total_tokens ?? 0),
        totalPrice: data.session?.totalPrice! + finalPrice,
      });
    }
    console.info({ iaResponse: response.choices[0].message?.content });
    return response;
  }
}
