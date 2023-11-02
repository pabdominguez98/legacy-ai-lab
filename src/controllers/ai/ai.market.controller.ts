import { CompanyDAO, type ICompany } from '@dupin/dupin-knex';
import { type NextFunction, type Request, type Response } from 'express';
import { type IInputValidator } from '../../common/types';
import { inputValidator } from '../../common/validators/input.validator';
import { MarketplaceInputDto } from '../../dto/input/marketplace.input.dto';
import { AIMeliService } from '../../services/openai/usecases/meli/ai.meli.service';
import { decryptOpenAiCustomKeyFromCompany } from '../../services/crypto/utils';
export class AIMarketController {
  public async generateMarketplaceResponse(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const inputDto = new MarketplaceInputDto(req.body).buildMeli();
      const validation: IInputValidator = await inputValidator(inputDto);
      if (!validation.success) {
        req.statusCode = 400;
        next(new Error(validation.message));
        return;
      }
      const _companyDAO = new CompanyDAO();
      const company: ICompany | null = await _companyDAO.getByUuid(
        inputDto.companyUuid
      );
      if (!company) {
        req.statusCode = 404;
        next(new Error('Company not found'));
        return;
      }
      let customApiKey = decryptOpenAiCustomKeyFromCompany(company);
      const _meliService: AIMeliService = new AIMeliService(customApiKey);
      const response = await _meliService.processQuestion(inputDto);
      res.status(200).json(response);
    } catch (err: any) {
      next(err);
    }
  }
}
