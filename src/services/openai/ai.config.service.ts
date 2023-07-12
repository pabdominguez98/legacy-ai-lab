import { Configuration, OpenAIApi } from 'openai';

export class AIConfigService {
  protected OPENAI_API_KEY: string | undefined;
  protected OPEN_API_MODEL: string | undefined;
  protected _openai: OpenAIApi;

  constructor() {
    this.OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    this.OPEN_API_MODEL = process.env.OPEN_API_MODEL;

    const configuration = new Configuration({
      apiKey: this.OPENAI_API_KEY,
    });
    this._openai = new OpenAIApi(configuration);
  }
}
