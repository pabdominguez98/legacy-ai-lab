import { ICompany } from '@dupin/dupin-knex';
import { CompanyDAO as CompDAO } from '@dupin/dupin-knex/dist/dao/company/company.dao';

export class CompanyDAO {
  private _companyDAO: CompDAO = new CompDAO();
  constructor() {}

  public async getByUuid(
    companyUuid: string
  ): Promise<ICompany | null> {
    return await this._companyDAO.getByUuid(companyUuid);
  }
}
