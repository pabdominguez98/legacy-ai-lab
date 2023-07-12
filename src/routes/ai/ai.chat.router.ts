import { Router } from 'express';
import { AIChatController } from '../../controllers/ai/ai.chat.controller';
import { IAIChatController } from './ai.interface';

export class AiChatRouter {
  private _router: Router;
  private _aiChatController: IAIChatController = new AIChatController();

  constructor() {
    this._router = Router();
    this.initRoutes();
  }
  private initRoutes(): void {
    this._router.post(
      '/chat',
      this._aiChatController.generateChatResponse.bind(this._aiChatController)
    );
  }
  get router(): Router {
    return this._router;
  }
}
