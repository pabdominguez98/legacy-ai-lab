import { Router } from 'express';
import { AIChatController } from '../../controllers/ai/ai.chat.controller';
import { AIMarketController } from '../../controllers/ai/ai.market.controller';
import { type IAIChatController } from './ai.interface';

export class AiChatRouter {
  private readonly _router: Router;
  private readonly _aiChatController: IAIChatController =
    new AIChatController();
  private readonly _marketController: AIMarketController =
    new AIMarketController();

  constructor() {
    this._router = Router();
    this.initRoutes();
  }

  private initRoutes(): void {
    this._router.post(
      '/chat',
      this._aiChatController.generateChatResponse.bind(this._aiChatController)
    );
    this._router.post(
      '/meli',
      this._marketController.generateMarketplaceResponse.bind(
        this._marketController
      )
    );
  }

  get router(): Router {
    return this._router;
  }
}
