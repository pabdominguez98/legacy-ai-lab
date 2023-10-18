import { Router } from 'express';
import { AIChatController } from '../../controllers/ai/ai.chat.controller';
import { type IAIChatController } from './ai.interface';
import { apiAuthMiddleware } from '@dupin/dupin-auth-module';
import { agentMandatory } from '../../middlewares/agent.middleware';

export class AiChatRouter {
  private readonly _router: Router;
  private readonly _aiChatController: IAIChatController =
    new AIChatController();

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
      '/chat/reply',
      apiAuthMiddleware,
      agentMandatory,
      this._aiChatController.generateReplyResponse.bind(this._aiChatController)
    );
  }

  get router(): Router {
    return this._router;
  }
}
