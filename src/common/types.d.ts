import { type Request } from 'express';

export interface IRequestExtended extends Request {
  auth?: any;
}

export interface IInputValidator {
  success: boolean;
  message?: string;
}

export interface IDataPaginator<T> {
  success: boolean;
  data: T[];
  count: number;
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}
