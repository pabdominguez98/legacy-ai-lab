import {
  AISessionModel,
  type IAISession,
  AISessionStatus,
} from '@dupin/mongoose';
import { type Document } from 'mongoose';

export class SessionDAO {
  public async getByConversationUuid(
    conversationUuid: string
  ): Promise<Document<IAISession> | null> {
    return await AISessionModel.findOne({
      conversationUuid,
      status: AISessionStatus.ACTIVE,
    }).lean();
  }

  public async getAndUpdateMetaInfo(
    sessionUuid: string,
    contextUuids: string[]
  ): Promise<IAISession> {
    const getDataUuid: any = await AISessionModel.findOne({
      sessionUuid,
    }).lean();
    const metaInformation: string[] = getDataUuid.metaInformation;
    const mixMetaData: string[] = [...contextUuids, ...metaInformation];
    const uniqueArray: string[] = [...new Set(mixMetaData)];
    return await AISessionModel.findOneAndUpdate(
      { sessionUuid },
      { $set: { metaInformation: uniqueArray } }
    ).lean();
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
    if (!update) {
      return null;
    }
    return await AISessionModel.findOne({ sessionUuid }).lean();
  }

  public async create(sessionModel: IAISession): Promise<Document<IAISession>> {
    const stageDocument: Document = new AISessionModel(sessionModel);
    return await stageDocument.save();
  }
}
