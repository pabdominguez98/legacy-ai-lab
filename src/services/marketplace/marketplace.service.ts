import { AI_MARKETPLACE_ENTRY } from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import {
  AIMeliService,
  IMarketplaceQuestionWithAction,
} from '../openai/usecases/meli/ai.meli.service';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';
import { CompanyDAO, ICompany } from '@dupin/dupin-knex';
import { decryptOpenAiCustomKeyFromCompany } from '../crypto/utils';

export class AiMarketplacetService {
  public async customMarketplace(
    payload: IMarketplaceQuestionWithAction
  ): Promise<null> {
    try {
      const _rabbitService = RabbitMQService.getInstance();
      await _rabbitService.init();
      const _companyDAO = new CompanyDAO();
      
      switch (payload.action?.channel) {
        case AI_MARKETPLACE_ENTRY.MERCADOLIBRE:
          const company: ICompany | null = await _companyDAO.getByUuid(
            payload.companyUuid
          );
          if (!company) {
            console.error(`Company not found with id ${payload.companyUuid}`);
            return null;
          }
          let customApiKey = decryptOpenAiCustomKeyFromCompany(company);
          const _meliService: AIMeliService = new AIMeliService(customApiKey);
          const response = await _meliService.processQuestion(payload);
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
