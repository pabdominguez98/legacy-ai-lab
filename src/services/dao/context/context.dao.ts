import { AIContextModel, type IAIContext } from '@dupin/mongoose';
import { type Document } from 'mongoose';
import { type IDataPaginator } from '../../../common/types';

export class ContextDAO {
  public async getCompanyQuestionDataMetaInfo(
    contextUuids: string[]
  ): Promise<IAIContext[]> {
    return await AIContextModel.find(
      {
        contextUuid: { $in: contextUuids },
      },
      { _id: 0, answer: 1, question: 1 }
    ).lean();
  }

  public async getCompanyQuestionData(
    categoryUuid: string,
    questions: string[]
  ): Promise<IAIContext[]> {
    return await AIContextModel.find(
      {
        categoryUuid,
        question: { $in: questions },
      },
      {
        _id: 0,
        question: 1,
        answer: 1,
        contextUuid: 1,
        filename: 1,
        fileUrl: 1,
        mimeType: 1,
        contextAction: 1,
      }
    ).lean();
  }

  public async getQAByCategoryUuid(
    categoryUuid: string,
    page: number = 0,
    limit: number = 0
  ): Promise<IDataPaginator<Document<IAIContext>>> {
    const offset: number = page * limit;
    const data: Array<Document<IAIContext>> = await AIContextModel.find({
      categoryUuid,
    })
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
