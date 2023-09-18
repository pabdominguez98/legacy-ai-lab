export class ReplyInputDto {
  messageUuid: string;
  companyUuid: string;

  constructor(data: any) {
    this.messageUuid = data.messageUuid;
    this.companyUuid = data.companyUuid;
  }

  public build(): any {
    return this;
  }
}
