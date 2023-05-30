import { Document } from 'mongoose';
import { IMessage, MessageModel } from '@dupin/mongoose';
import { IDataPaginator } from '../../../common/types';

export class MessageDAO {
  constructor() {}

  public async getLastConversationMessages(
    conversationUuid: string,
    page: number = 0,
    limit: number = 10
  ): Promise<IDataPaginator<Document<IMessage>>> {
    const offset: number = page * limit;
    const data: Document<IMessage>[] = await MessageModel.find({
      conversationUuid,
    })
      .sort({ _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = await MessageModel.countDocuments({
      conversationUuid,
    });
    const totalPages: number = Math.floor(totalCount / limit);
    return {
      success: true,
      data,
      count: data.length,
      page,
      limit,
      totalCount,
      totalPages,
    };
  }
}
