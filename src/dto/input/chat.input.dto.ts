export class ChatInputDto {
  private readonly conversationUuid: string;
  private readonly companyUuid: string;
  constructor(data: any) {
    this.conversationUuid = data.conversationUuid;
    this.companyUuid = data.companyUuid;
  }

  public build(): any {
    return {
      conversationUuid: this.conversationUuid,
      companyUuid: this.companyUuid,
    };
  }
}
