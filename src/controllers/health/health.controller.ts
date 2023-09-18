import { Request, Response } from 'express';
import { getServiceEnvironment } from '../../common/utils/environment.resolver';
import { getServiceVersion } from '../../common/utils/version.resolver';

export class HealthcheckController {
  constructor() {}

  getStatus = (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      health: 'Up!',
      environment: getServiceEnvironment(),
      version: getServiceVersion(),
    });
  };
}
