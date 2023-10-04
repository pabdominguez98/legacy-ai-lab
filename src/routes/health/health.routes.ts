import { Router } from 'express';
import { HealthcheckController } from '../../controllers/health/health.controller';

export class HealthRouter {
  public router;
  private readonly _healthController: HealthcheckController =
    new HealthcheckController();

  constructor() {
    this.router = Router();
    this.initRoutes();
  }

  private initRoutes(): void {
    this.router.get(
      '/',
      this._healthController.getStatus.bind(this._healthController)
    );
  }
}
