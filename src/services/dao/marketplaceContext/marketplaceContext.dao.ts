import {
  MarketplaceContextModel,
  type IMarketplaceContext,
} from '@dupin/mongoose';
import { type IDataPaginator } from '../../../common/types';

export class MarketplaceContextDAO {
  private readonly _model: typeof MarketplaceContextModel;

  constructor() {
    this._model = MarketplaceContextModel;
  }

  async findByUuid(uuid: string): Promise<IMarketplaceContext | null> {
    const item = await this._model.findOne({ itemUuid: uuid }).exec();
    if (!item) {
      return null;
    }
    return item;
  }

  public async getContextsByItemUuid(
    itemUuid: string,
    page: number = 0,
    limit: number = 10
  ): Promise<IDataPaginator<IMarketplaceContext>> {
    const offset: number = page * limit;
    const data: IMarketplaceContext[] = await this._model
      .find({
        itemUuid,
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
