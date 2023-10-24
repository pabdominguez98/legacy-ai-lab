import { type NextFunction, type Request, type Response } from 'express';

export interface IAIChatController {
  generateChatResponse: (
    req: Request | any,
    res: Response,
    next: NextFunction
  ) => Promise<void>;
}
