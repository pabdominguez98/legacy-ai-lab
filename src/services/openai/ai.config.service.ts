import { OpenAI, type ClientOptions } from 'openai';

export abstract class AIConfigService {
  protected OPENAI_API_KEY: string | undefined;
  protected OPEN_API_MODEL: string | undefined;
  protected OPENAI_MODERATION_MODEL: string | undefined;
  protected _openai: OpenAI;
  protected isCustomKey: boolean = false;

  constructor(customApiKey: string | null) {
    if(customApiKey) {
      this.isCustomKey = true;
    }
    this.OPENAI_API_KEY = customApiKey ?? process.env.OPENAI_API_KEY;
    this.OPEN_API_MODEL = process.env.OPEN_API_MODEL;
    this.OPENAI_MODERATION_MODEL =
      process.env.OPENAI_MODERATION_MODEL ?? 'text-moderation-latest';
    
    const options: ClientOptions = {
      apiKey: this.OPENAI_API_KEY,
      timeout: 60000,
    };
    this._openai = new OpenAI(options);
  }
}
