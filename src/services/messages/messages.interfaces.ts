import { type IConversation } from '@dupin/dupin-knex';

export interface IConversationExtended extends IConversation {
  currentWaiter: string;
}
