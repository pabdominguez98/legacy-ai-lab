import { type NextFunction, type Response } from 'express';
import { getEmailByAuthData } from '../common/utils/jwt/jwt.utils';
import { AgentDAO, type IAgent } from '@dupin/dupin-knex';
import { type IRequestExtendedAgent } from './interfaces/agent.middleware.interfaces';

export const agentMandatory = async (
  req: IRequestExtendedAgent | any,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const agentDAO: AgentDAO = new AgentDAO();
  try {
    const agent: IAgent | any = await agentDAO.getByEmail(
      getEmailByAuthData(req.auth)
    );
    if (!agent) {
      const error: any = new Error('Token user not found');
      req.statusCode = 403;
      next(error);
      return;
    }
    req.agent = agent;
    next();
  } catch (err: any) {
    next(err);
  }
};
