import { AICategoryModel, type IAICategory } from '@dupin/mongoose';
import { type IDataPaginator } from '../../../common/types';

export class CategoryDAO {
  public async getCompanyCategories( props: {
    companyUuid: string,
    page: number,
    limit: number,
    categoriesToAvoidUuid?: string[]
  }): Promise<IDataPaginator<IAICategory>> {
    const { companyUuid, limit = 20, page = 0, categoriesToAvoidUuid } = props
    const query = {
      companyUuid,
      categoryUuid: {
        $nin: categoriesToAvoidUuid ?? [],
      }
    }
    const offset: number = page * limit;
    const data: Array<IAICategory> = await AICategoryModel.find(query)
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount: number = await AICategoryModel.countDocuments(query);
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
  public async updateCategoryByUuid(categoryUuid: string, data: Partial<IAICategory>) {
    const category = await AICategoryModel.findOneAndUpdate(
      { categoryUuid },
      data,
      { new: true }
    );
    return category;
  }
}
