import { type IAISession } from '@dupin/mongoose';
import similarity from 'compute-cosine-similarity';
import { OpenAI, type ClientOptions } from 'openai';
import { calculatePriceToken } from '../../common/utils/ai.utils';
import { SessionDAO } from '../dao/session/session.dao';

const apiKey = process.env.OPENAI_API_KEY as string;
const model = process.env.OPENAI_EMBEDDINGS_MODEL ?? 'text-embedding-ada-002';

export class AIEmbeddingsService {
  private readonly openai: OpenAI;
  private readonly configuration: ClientOptions;
  private readonly _sessionDAO: SessionDAO;

  constructor() {
    this.configuration = {
      apiKey,
    };
    this.openai = new OpenAI(this.configuration);
    this._sessionDAO = new SessionDAO();
  }

  public generateEmbedding = async (
    text: string
  ): Promise<[number[], number]> => {
    const response = await this.openai.embeddings.create({
      input: text,
      model,
    });
    const promptTokens = response.usage.prompt_tokens;
    return [response.data[0].embedding, promptTokens];
  };

  public selectCategory = async (data: {
    categories: string[];
    message: string;
    session: IAISession;
  }): Promise<string | null> => {
    const { categories, message: text, session } = data;
    let tokens = 0;
    const [textEmbedding, textTokens] = await this.generateEmbedding(text);
    tokens += textTokens;
    const categoryEmbeddings = await Promise.all(
      categories.map(async (category) => {
        const [embedding, t] = await this.generateEmbedding(category);
        tokens += t;
        return embedding;
      })
    );

    const { finalPrice } = calculatePriceToken(textTokens, 0, model);

    await this._sessionDAO.update(session.sessionUuid, {
      totalEmbeddingTokens: data.session.totalEmbeddingTokens + tokens,
      totalPrice: data.session?.totalPrice! + finalPrice,
    });
    const cosineSimilarities = categoryEmbeddings.map((categoryEmbedding) =>
      similarity(textEmbedding, categoryEmbedding)
    );
    const maxSimilarity = Math.max(...(cosineSimilarities as number[]));
    console.log({
      maxSimilarity,
      category: categories[cosineSimilarities.indexOf(maxSimilarity)],
    });
    if (maxSimilarity < 0.8) return null;
    return categories[cosineSimilarities.indexOf(maxSimilarity)];
  };
}
