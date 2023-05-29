import { Router } from 'express';
import { HealthRouter } from './health/health.routes';

export class IndexRouter {
  private _router: Router;
  constructor() {
    this._router = Router();
    this.initRoutes();
  }

  private initRoutes() {
    this.router.use('/health', new HealthRouter().router);
  }

  get router(): Router {
    return this._router;
  }
}
