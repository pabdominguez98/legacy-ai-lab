import { IRequestExtended } from '@dupin/dupin-auth-module';
import { IAgent } from '@dupin/dupin-knex';

export interface IRequestExtendedAgent extends IRequestExtended {
  agent: IAgent;
}
