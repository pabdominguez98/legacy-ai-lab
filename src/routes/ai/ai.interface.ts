import { type NextFunction, type Response, type Request } from 'express';

export interface IAIChatController {
  generateChatResponse: (
    req: Request | any,
    res: Response,
    next: NextFunction
  ) => Promise<void>;
  generateReplyResponse: (
    req: Request | any,
    res: Response,
    next: NextFunction
  ) => Promise<void>;
}
