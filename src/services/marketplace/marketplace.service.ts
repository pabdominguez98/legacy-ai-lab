import { AI_MARKETPLACE_ENTRY } from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import {
  AIMeliService,
  IMarketplaceQuestionWithAction,
} from '../openai/usecases/meli/ai.meli.service';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

export class AiMarketplacetService {
  private _meliService: AIMeliService;
  constructor() {
    this._meliService = new AIMeliService();
  }
  public async customMarketplace(
    payload: IMarketplaceQuestionWithAction
  ): Promise<null> {
    try {
      const _rabbitService = RabbitMQService.getInstance();
      await _rabbitService.init();

      switch (payload.action?.channel) {
        case AI_MARKETPLACE_ENTRY.MERCADOLIBRE:
          // console.info(payload);
          const response = await this._meliService.processQuestion(payload);
          await _rabbitService.sendMarketplaceResponse(response);
          break;
        default:
          break;
      }
      return null;
    } catch (err) {
      // TODO: // Return a proper error
      console.error(err);
      return null;
    }
  }
}
