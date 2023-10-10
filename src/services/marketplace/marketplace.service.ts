import {
  AI_CHANNEL_ENTRY,
  MARKETPLACE_ACTION_TYPE,
} from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

export class AiMarketplacetService {
  constructor() {}

  public async customMarketplace(payload: any) {
    const _rabbitService = RabbitMQService.getInstance();
    await _rabbitService.init();
    switch (payload.action?.channel) {
      case AI_CHANNEL_ENTRY.MARKETPLACE:
        console.log(payload);
        Object.assign(payload, {
          responsePayload: 'Respuesta',
          action: {
            channel: AI_CHANNEL_ENTRY.MARKETPLACE,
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
