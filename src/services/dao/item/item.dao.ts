import { MarketplaceItemModel, type IMarketplaceItem } from '@dupin/mongoose';

export class MarketplaceItemDAO {
  private readonly _model: typeof MarketplaceItemModel;

  constructor() {
    this._model = MarketplaceItemModel;
  }

  async findByUuid(uuid: string): Promise<IMarketplaceItem | null> {
    const item = await this._model.findOne({ itemUuid: uuid }).exec();
    if (!item) {
      return null;
    }
    return item;
  }
}
