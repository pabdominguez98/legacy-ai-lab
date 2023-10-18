import { type AI_MESSAGE_ACTION_TYPE } from '@dupin/dupin-knex';
import { type IAISession, type MessageTypes } from '@dupin/mongoose';
import { type ChatCompletionMessage } from 'openai/resources/chat';

export interface IAIFileContextProps {
  hasFile: boolean | null;
  fileUrl: string | null;
  fileName: string | null;
  mimeType: MessageTypes | null;
}
export interface IGeneratedResponse {
  success: boolean;
  data: string | boolean | any;
  score: number;
  currentWaiterError?: boolean;
  type: AI_MESSAGE_ACTION_TYPE;
  file?: IAIFileContextProps;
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
  messagesToSend: ChatCompletionMessage[];
  model: string;
  session: IAISession;
  stopSequences?: string[];
  customOpenAiKey?: string;
}

export interface IRequestDataSetQuestion {
  availableQuestions: string[];
  contextCuestion: string;
  session: IAISession;
  customOpenAiKey: string;
}

export type SelectedQuestions = boolean | string[];
