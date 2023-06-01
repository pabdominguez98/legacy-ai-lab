import { AISessionModel, IAISession, AISessionStatus } from '@dupin/mongoose';
import { Document } from 'mongoose';

export class SessionDAO {
  constructor() {}

  public async getByConversationUuid(
    conversationUuid: string
  ): Promise<Document<IAISession> | null> {
    return await AISessionModel.findOne({
      conversationUuid,
      status: AISessionStatus.ACTIVE,
    }).lean();
  }

  public async getAndUpdateSession(
    conversationUuid: string,
    categoryUuid: string
  ): Promise<IAISession> {
    return await AISessionModel.findOneAndUpdate(
      { conversationUuid },
      { $set: { categoryUuid } }
    ).lean();
  }

  public async update(
    sessionUuid: string,
    dataToUpdate: Partial<IAISession>
  ): Promise<Document<IAISession> | null> {
    const update: any = await AISessionModel.updateOne(
      { sessionUuid },
      { $set: dataToUpdate }
    )
      .lean()
      .exec();
    if (!!!update) {
      return null;
    }
    return await AISessionModel.findOne({ sessionUuid }).lean();
  }

  public async create(sessionModel: IAISession): Promise<Document<IAISession>> {
    const stageDocument: any = new AISessionModel(sessionModel);
    return await stageDocument.save();
  }
}
