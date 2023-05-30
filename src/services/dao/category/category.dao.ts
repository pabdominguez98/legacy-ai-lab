import { Document } from 'mongoose';
import { IDataPaginator } from '../../../common/types';
import { IAICategory, AICategoryModel } from '@dupin/mongoose';

export class CategoryDAO {
  constructor() {}

  public async getCompanyCategories(
    companyUuid: string,
    page: number = 0,
    limit: number = 20
  ): Promise<IDataPaginator<Document<IAICategory>>> {
    const offset: number = page * limit;
    const data: Document<IAICategory>[] = await AICategoryModel.find({
      companyUuid,
    })
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = await AICategoryModel.countDocuments({
      companyUuid,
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
