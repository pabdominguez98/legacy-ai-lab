import { type IRequestExtended } from '@dupin/dupin-auth-module';
import { type IAgent } from '@dupin/dupin-knex';

export interface IRequestExtendedAgent extends IRequestExtended {
  agent: IAgent;
}
