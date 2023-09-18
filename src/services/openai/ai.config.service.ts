import { Configuration, OpenAIApi } from 'openai';

export class AIConfigService {
  protected OPENAI_API_KEY: string | undefined;
  protected OPEN_API_MODEL: string | undefined;
  protected OPEN_API_MODEL_PROMPT_ANALAYZE: string | undefined;
  protected _openai: OpenAIApi;

  constructor() {
    this.OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    this.OPEN_API_MODEL = process.env.OPEN_API_MODEL;
    this.OPEN_API_MODEL_PROMPT_ANALAYZE =
      process.env.OPEN_API_MODEL_PROMPT_ANALAYZE;

    const configuration = new Configuration({
      apiKey: this.OPENAI_API_KEY,
    });
    this._openai = new OpenAIApi(configuration);
  }
}
