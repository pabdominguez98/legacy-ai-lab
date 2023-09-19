import { IAISession } from "@dupin/mongoose";
import { ChatCompletionRequestMessage } from "openai";

export enum AI_MESSAGE_ACTION_TYPE {
  CLOSE_CONVERSATION = 'CLOSE_CONVERSATION',
  CONTINUE_CONVERSATION = 'CONTINUE_CONVERSATION',
  DECOUPLE_CONVERSATION = 'DECOUPLE_CONVERSATION'
}

export interface IGeneratedResponse {
  success: boolean;
  data: string | boolean | any;
  score: number;
  currentWaiterError?: boolean;
  type?: AI_MESSAGE_ACTION_TYPE
}

export interface IIAResponse {
  goodbyeResponse: string | null;
  response: string | boolean;
}

export interface IContextResponses {
  condition: string;
  response: string | boolean;
}

export interface IDetermineCategoryResponse {
  success: boolean;
  category: string | null;
}

export interface IInputCompletionService {
  messagesToSend: ChatCompletionRequestMessage[],
  model: string,
  session: IAISession,
  stopSequences?: string[]
}

export interface IRequestDataSetQuestion {
  availableQuestions: string[], 
  contextCuestion: string, 
  session: IAISession
}

export type SelectedQuestions = boolean | string[];
