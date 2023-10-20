import {
  AI_MARKETPLACE_ENTRY,
  MARKETPLACE_ACTION_TYPE,
} from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

export class AiMarketplacetService {
  public async customMarketplace(payload: any): Promise<null> {
    const _rabbitService = RabbitMQService.getInstance();
    await _rabbitService.init();
    switch (payload.action?.channel) {
      case AI_MARKETPLACE_ENTRY.MERCADOLIBRE:
        console.info(payload);
        Object.assign(payload, {
          responsePayload: 'Respuesta',
          action: {
            channel: AI_MARKETPLACE_ENTRY.MERCADOLIBRE,
            actionType: MARKETPLACE_ACTION_TYPE.MKP_SEND,
          },
        });
        await _rabbitService.sendMarketplaceResponse(payload);

        break;

      default:
        break;
    }
    return null;
  }
}
