import { NextFunction, Response, Request } from 'express';

export interface IAIChatController {
  generateChatResponse(
    req: Request | any,
    res: Response,
    next: NextFunction
  ): Promise<void>;
}
