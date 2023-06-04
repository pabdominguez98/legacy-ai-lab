import {v4 as uuidv4} from 'uuid';
import { NextFunction, Request, Response } from 'express';
import { ChatInputDto } from '../../dto/input/chat.input.dto';
import { IInputValidator } from '../../common/types';
import { inputValidator } from '../../common/validators/input.validator';
import { IGeneratedResponse } from '../../services/openai/ai.interfaces';
import { AIChatService } from '../../services/openai/ai.chat.service';
import { SessionDAO } from '../../services/dao/session/session.dao';
import { AISessionStatus, IAISession } from '@dupin/mongoose';

export class AIChatController {
  private _aiChatService: AIChatService = new AIChatService();
  private _sessionDAO: SessionDAO = new SessionDAO();
  constructor() {}

  public async generateChatResponse(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { body } = req;
      const inputDTO: any = new ChatInputDto(body).build();
      const validation: IInputValidator = await inputValidator(inputDTO);
      if (!!!validation.success) {
        req.statusCode = 400;
        return next(new Error(validation.message));
      }
      let sessionLookUp: any | IAISession | null =
        await this._sessionDAO.getByConversationUuid(inputDTO.conversationUuid);
      if(!!!sessionLookUp){
        sessionLookUp = await this._sessionDAO.create({
          sessionUuid: uuidv4(),
          conversationUuid: inputDTO.conversationUuid,
          categoryUuid: null,
          status: AISessionStatus.ACTIVE,
          available: true,
          currentWaiter: uuidv4(),
          isWelcomed: false,
          metaInformation: [],
        });
      }
      const generateResponse: IGeneratedResponse =
        await this._aiChatService.generateResponse(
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
