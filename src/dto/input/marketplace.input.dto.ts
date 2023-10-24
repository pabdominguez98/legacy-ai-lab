import {
  AI_MARKETPLACE_ENTRY,
  MARKETPLACE_ACTION_TYPE,
} from '@dupin/dupin-knex/dist/interfaces/ai/Ai.interfaces';
import { ChannelType, StatusType } from '@dupin/mongoose';
import { IMarketplaceQuestionWithAction } from '../../services/openai/usecases/meli/ai.meli.service';

export class MarketplaceInputDto {
  private readonly itemUuid: string;
  private readonly companyUuid: string;
  private readonly question: string;
  constructor(data: any) {
    this.itemUuid = data.itemUuid;
    this.companyUuid = data.companyUuid;
    this.question = data.question;
  }

  public buildMeli(): IMarketplaceQuestionWithAction {
    return {
      questionUuid: '1111111111',
      questionId: 1111111111,
      channel: ChannelType.MERCADOLIBRE,
      content: this.question,
      from: { userId: 276657565, answeredQuestions: 1 },
      status: StatusType.UNANSWERED,
      answer: null,
      itemId: this.itemUuid,
      userId: '0',
      timestamp: 0,
      companyUuid: this.companyUuid,
      action: {
        channel: AI_MARKETPLACE_ENTRY.MERCADOLIBRE,
        actionType: MARKETPLACE_ACTION_TYPE.MKP_SEND,
      },
    };
  }
}
