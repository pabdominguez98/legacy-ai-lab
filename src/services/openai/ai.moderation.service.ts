import { AIConfigService } from './ai.config.service';

export class AIModerationService extends AIConfigService {

  constructor(customApiKey: string | null) {
    super(customApiKey);
  }
  
  public async isViolatePolicy(message: string): Promise<boolean> {
    return await this.getModeration(message);
  }

  private async getModeration(message: string) {
    try {
      const response = await this._openai.moderations.create({
        input: message,
        model: this.OPENAI_MODERATION_MODEL
      })
      const isViolate = response.results[0].flagged
      return isViolate
    }catch (e: any) {
      console.error(e.message)
      return false
    }
  }
}