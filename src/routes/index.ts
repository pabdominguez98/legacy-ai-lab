import { Router } from 'express';
import { HealthRouter } from './health/health.routes';
import { AiChatRouter } from './ai/ai.chat.router';

export class IndexRouter {
  private _router: Router;
  constructor() {
    this._router = Router();
    this.initRoutes();
  }

  private initRoutes() {
    this._router.use('/health', new HealthRouter().router);
    this._router.use('/ai', new AiChatRouter().router);
  }

  get router(): Router {
    return this._router;
  }
}
