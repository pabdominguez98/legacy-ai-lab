import {
  ContextStatus,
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
    const query = {
      itemUuid,
      status: ContextStatus.APPROVED
    }
    const data: IMarketplaceContext[] = await this._model
      .find(query)
      .skip(offset)
      .limit(limit)
      .lean();
    const totalCount = await this._model.countDocuments(query)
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

  public async updateContextByUuid(marketplaceContextUuid: string, data: Partial<IMarketplaceContext>) {
    const context = await this._model.findOneAndUpdate(
      { contextUuid: marketplaceContextUuid },
      data,
      { new: true }
    );
    return context;
  }
}
