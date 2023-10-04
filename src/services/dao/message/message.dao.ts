import { type Document } from 'mongoose';
import { type IMessage, MessageModel } from '@dupin/mongoose';
import { type IDataPaginator } from '../../../common/types';

export class MessageDAO {
  public async getLastCustomerConversationMessages(
    conversationUuid: string,
    page: number = 0,
    limit: number = 10
  ): Promise<IDataPaginator<Document<IMessage>>> {
    const findAIMessage: IMessage[] = await MessageModel.find({
      conversationUuid,
      fromMe: true,
    })
      .sort({ _id: -1 })
      .lean();
    if (findAIMessage.length === 0) {
      const offset: number = page * limit;
      const data: Array<Document<IMessage>> = await MessageModel.find({
        conversationUuid,
        fromMe: false,
      })
        .sort({ _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean();
      const totalCount: number = data.length;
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
    const lastAIMessage: IMessage | any = findAIMessage[0];
    const offset: number = page * limit;
    const data: Array<Document<IMessage>> = await MessageModel.find({
      conversationUuid,
      fromMe: false,
      timestamp: { $gt: lastAIMessage.timestamp },
    })
      .sort({ _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = data.length;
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

  public async getLastConversationMessages(
    conversationUuid: string,
    page: number = 0,
    limit: number = 10
  ): Promise<IDataPaginator<Document<IMessage>>> {
    const offset: number = page * limit;
    const data: Array<Document<IMessage>> = await MessageModel.find({
      conversationUuid,
    })
      .sort({ _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = data.length;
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
