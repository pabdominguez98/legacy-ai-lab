import { type Document } from 'mongoose';
import { type IDataPaginator } from '../../../common/types';
import { type IAICategory, AICategoryModel } from '@dupin/mongoose';

export class CategoryDAO {
  public async getCompanyCategories(
    companyUuid: string,
    page: number = 0,
    limit: number = 20
  ): Promise<IDataPaginator<Document<IAICategory>>> {
    const offset: number = page * limit;
    const data: Array<Document<IAICategory>> = await AICategoryModel.find({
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
