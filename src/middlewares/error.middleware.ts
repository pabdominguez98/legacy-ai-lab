import { type NextFunction, type Response } from 'express';
import { type IRequestExtended } from '../common/types';

export const errorMiddleware = (
  err: Error,
  req: IRequestExtended,
  res: Response,
  _next: NextFunction
): void => {
  console.error(err);
  const statusError: number = req.statusCode ?? 500;
  res.status(statusError).json({
    success: false,
    message: err.message,
  });
};
