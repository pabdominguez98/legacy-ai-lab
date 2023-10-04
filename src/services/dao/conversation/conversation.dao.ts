import { type IConversation } from '@dupin/dupin-knex';
import { ConversationDAO as ConvDAO } from '@dupin/dupin-knex/dist/dao/conversation/conversation.dao';

export class ConversationDAO {
  private readonly _conversationDAO: ConvDAO = new ConvDAO();

  public async getByUuid(
    conversationUuid: string
  ): Promise<IConversation | null> {
    return await this._conversationDAO.getByUuid(conversationUuid);
  }
}
