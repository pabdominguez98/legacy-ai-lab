import { OpenAIApi, Configuration } from 'openai'
import similarity from 'compute-cosine-similarity'
import { type IAISession } from '@dupin/mongoose'
import { SessionDAO } from '../dao/session/session.dao'

const apiKey = process.env.OPENAI_API_KEY as string
const model = process.env.OPENAI_EMBEDDINGS_MODEL ?? 'text-embedding-ada-002'

export class AIEmbeddingsService {
  private readonly openai: OpenAIApi
  private readonly configuration: Configuration
  private readonly _sessionDAO: SessionDAO

  constructor () {
    this.configuration = new Configuration({
      apiKey
    })
    this.openai = new OpenAIApi(this.configuration)
    this._sessionDAO = new SessionDAO()
  }

  public generateEmbedding = async (text: string): Promise<[number[], number]> => {
    const response = await this.openai.createEmbedding({
      input: text,
      model
    })
    const promptTokens = response.data.usage.prompt_tokens
    return [response.data.data[0].embedding, promptTokens]
  }

  public selectCategory = async (data: { categories: string[], message: string, session: IAISession }): Promise<string | null> => {
    const { categories, message: text, session } = data
    let tokens = 0
    const [textEmbedding, textTokens] = await this.generateEmbedding(text)
    tokens += textTokens
    const categoryEmbeddings = await Promise.all(
      categories.map(async (category) => {
        const [embedding, t] = await this.generateEmbedding(category)
        tokens += t
        return embedding
      })
    )
    await this._sessionDAO.update(session.sessionUuid, { totalEmbeddingTokens: data.session.totalEmbeddingTokens + tokens })
    const cosineSimilarities = categoryEmbeddings.map((categoryEmbedding) =>
      similarity(textEmbedding, categoryEmbedding)
    )
    const maxSimilarity = Math.max(...cosineSimilarities as number[])
    console.log({
      maxSimilarity,
      category: categories[
        cosineSimilarities.indexOf(maxSimilarity)
      ]
    })
    if (maxSimilarity < 0.83) return null
    return categories[
      cosineSimilarities.indexOf(maxSimilarity)
    ]
  }
}
