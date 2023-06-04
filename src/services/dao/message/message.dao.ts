import { Document } from 'mongoose';
import { IMessage, MessageModel } from '@dupin/mongoose';
import { IDataPaginator } from '../../../common/types';

export class MessageDAO {
  constructor() {}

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
      const data: Document<IMessage>[] = await MessageModel.find({
        conversationUuid,
        fromMe: false,
      })
        .sort({ _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean();
      const totalCount: number = await MessageModel.countDocuments({
        conversationUuid,
        fromMe: false,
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
    const lastAIMessage: IMessage | any = findAIMessage[0];
    const offset: number = page * limit;
    const data: Document<IMessage>[] = await MessageModel.find({
      conversationUuid,
      fromMe: false,
      _id: { $gt: lastAIMessage._id }, // Solo considerar los mensajes con un _id mayor que el _id del lastAIMessage
    })
      .sort({ _id: -1 })
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = await MessageModel.countDocuments({
      conversationUuid,
      fromMe: false,
      _id: { $gt: lastAIMessage._id }, // Contar solo los mensajes con un _id mayor que el _id del lastAIMessage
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
