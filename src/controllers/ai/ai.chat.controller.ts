import { CompanyDAO, type ICompany } from '@dupin/dupin-knex';
import {
  AISessionModel,
  AISessionStatus,
  type IAISession,
} from '@dupin/mongoose';
import { type NextFunction, type Request, type Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { type IInputValidator } from '../../common/types';
import { inputValidator } from '../../common/validators/input.validator';
import { ChatInputDto } from '../../dto/input/chat.input.dto';
import { AIChatService } from '../../services/openai/ai.chat.service';
import { type IGeneratedResponse } from '../../services/openai/ai.interfaces';

export class AIChatController {
  private readonly _companyDAO: CompanyDAO;

  constructor() {
    this._companyDAO = new CompanyDAO();
  }

  public async generateChatResponse(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { body } = req;
      const inputDTO: any = new ChatInputDto(body).build();
      const validation: IInputValidator = await inputValidator(inputDTO);
      if (!validation.success) {
        req.statusCode = 400;
        next(new Error(validation.message));
        return;
      }
      const companyData: ICompany | null = await this._companyDAO.getByUuid(
        inputDTO.companyUuid
      );
      if (!companyData) {
        req.statusCode = 404;
        next(new Error('Company not found'));
        return;
      }
      const _aiChatService: AIChatService = new AIChatService(companyData);
      const language: string | any = companyData.language;
      const sessionAiModel: string | any = companyData.sessionAiModel;
      console.info('The company language is: ', language);
      console.info('The company AI model is: ', sessionAiModel);
      let sessionLookUp: any | IAISession | null = await AISessionModel.findOne(
        { conversationUuid: inputDTO.conversationUuid }
      ).lean();
      if (!sessionLookUp) {
        sessionLookUp = new AISessionModel({
          sessionUuid: uuidv4(),
          conversationUuid: inputDTO.conversationUuid,
          categoryUuid: null,
          status: AISessionStatus.ACTIVE,
          available: true,
          language,
          sessionAiModel,
          sessionCloseIn: companyData.aiCloseTime,
          sessionCloseAt: null,
          currentWaiter: uuidv4(),
          isWelcomed: false,
          gpt3: 0,
          gpt4: 0,
          metaInformation: [],
        });
        await sessionLookUp.save();
      }
      const generateResponse: IGeneratedResponse =
        await _aiChatService.generateResponse(
          inputDTO.conversationUuid,
          inputDTO.companyUuid,
          'currentWaiter'
        );
      res.status(200).json(generateResponse);
    } catch (err: any) {
      next(err);
    }
  }
}
