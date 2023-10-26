import { IAICategory, IMarketplaceContext } from '@dupin/mongoose';
import similarity from 'compute-cosine-similarity';
import { OpenAI, type ClientOptions } from 'openai';
import { CategoryDAO } from '../dao/category/category.dao';
import { MarketplaceContextDAO } from '../dao/marketplaceContext/marketplaceContext.dao';
import _ from 'lodash';

const apiKey = process.env.OPENAI_API_KEY as string;
const model = process.env.OPENAI_EMBEDDINGS_MODEL ?? 'text-embedding-ada-002';

type SimilarityData<T> = T & {
  similarity: number;
};

export class AIEmbeddingsService {
  private readonly openai: OpenAI;
  private readonly configuration: ClientOptions;
  private readonly _categoryDao: CategoryDAO;
  private readonly _marketplaceContextDAO: MarketplaceContextDAO;

  constructor() {
    this.configuration = {
      apiKey,
    };
    this.openai = new OpenAI(this.configuration);
    this._categoryDao = new CategoryDAO();
    this._marketplaceContextDAO = new MarketplaceContextDAO();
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

  public selectBestSimilarity<T>(props: {
    data: SimilarityData<T>[],
    minSimilarity?: number,
    n: 1
  }): T | null;
  public selectBestSimilarity<T>(props: {
    data: SimilarityData<T>[],
    minSimilarity?: number,
    n?: number
  }): T[];
  public selectBestSimilarity<T>(props: {
    data: SimilarityData<T>[], 
    minSimilarity?: number,
    n?: number,
  }): T | T[] | null {
    const {data, minSimilarity, n = 1} = props
    const similarities = data.map(item => item.similarity);
    const maxSimilarity = Math.max(...(similarities as number[]));
    // Check if minSimilarity is setted and return null if the requirement is not success
    if (!_.isNil(minSimilarity) && maxSimilarity < minSimilarity) return null

    // If we want to choose more than one item, we sort data and retrive only the best n items or null in case of fail.
    if(n > 1) {
      data.sort((a, b) => b.similarity - a.similarity); 
      return data
        .slice(0, n)
        .map(item => { 
          const { similarity, ...rest } = item; 
          return rest as T; 
        });
    }
    // If n is not more than one, then just return 1 item without the similarity value appended
    const index = similarities?.indexOf(maxSimilarity) ?? -1;
    if(index !== -1) {
      const {similarity, ...propsData} = data[index];
      if(!_.isEmpty(propsData) && !_.isNil(propsData)) {
        return propsData as T
      }
    }
    return null
  }

  public selectCategory = async (categories: IAICategory[], text: string): Promise<{
    category: IAICategory | null;
    tokens: number
  }> => {
    let tokens = 0;
    // validate if categories have embeddings stored in db
    const [textEmbedding, textTokens] = await this.generateEmbedding(text);
    tokens += textTokens;
    const categoryEmbeddings = await Promise.all(
      categories.map(async (category) => {
        if(
          category.embeddingUpdatedAt &&
          category.updatedAt &&
          category.embedding &&
          category.updatedAt <= category.embeddingUpdatedAt
        ) {
            return category.embedding
        }
        const [embedding, t] = await this.generateEmbedding(category.keyword!);
        const updatedAt = Math.floor(Date.now() / 1000);
        const categoryUpdated = await this._categoryDao.updateCategoryByUuid(category.categoryUuid!, {
          embedding,
          embeddingUpdatedAt: updatedAt,
          updatedAt,
        })
        tokens += t;
        return categoryUpdated?.embedding;
      })
    );

    const cosineSimilarities = categoryEmbeddings.map((categoryEmbedding) =>
      similarity(textEmbedding, categoryEmbedding!)
    );

    const categoriesPlusSimilarity = [] 
    for(let i = 0; i < categories.length; i++) {
      categoriesPlusSimilarity.push({...categories[i], similarity: cosineSimilarities[i] ?? 0})
    }
  
    const categorySelected = this.selectBestSimilarity<IAICategory>({
      data: categoriesPlusSimilarity,
      n: 1,
      minSimilarity: 0.8
    })
    console.info({ categorySelected: categorySelected?.keyword })
    return {
      category: categorySelected,
      tokens
    };
  };

  public selectBestContexts = async (data: {
    contexts: IMarketplaceContext[];
    message: string;
    best?: number;
  }): Promise<[IMarketplaceContext[], number]> => {
    const { contexts, message: text, best = 3 } = data;
    let tokens = 0;
    // validate if categories have embeddings stored in db
    const [textEmbedding, textTokens] = await this.generateEmbedding(text);
    tokens += textTokens;
    const marketplaceContextEmbeddings = await Promise.all(
      contexts.map(async (context) => {
        if (
          context.embeddingUpdatedAt &&
          context.updatedAt &&
          context.embedding &&
          context.updatedAt <= context.embeddingUpdatedAt
        ) {
          return context.embedding;
        }
        const [embedding, t] = await this.generateEmbedding(`${context.question}: ${context.answer!}`);
        const updatedAt = Math.floor(Date.now() / 1000);
        const contextUpdated = await this._marketplaceContextDAO.updateContextByUuid(
          context.contextUuid!,
          {
            embedding,
            embeddingUpdatedAt: updatedAt,
            updatedAt,
          }
        );
        tokens += t;
        return contextUpdated?.embedding;
      })
    );

    const cosineSimilarities = marketplaceContextEmbeddings.map((categoryEmbedding) =>
      similarity(textEmbedding, categoryEmbedding!)
    );
    const maxSimilarity = Math.max(...(cosineSimilarities as number[]));
    if (maxSimilarity < 0.5) return [[], tokens];

    // Get the best n of contexts
    const contextsPlusSimilarity = [] 
    for(let i = 0; i < contexts.length; i++) {
      contextsPlusSimilarity.push({...contexts[i], similarity: cosineSimilarities[i] ?? 0})
    }

    const selectedContexts = this.selectBestSimilarity<IMarketplaceContext>({
      data: contextsPlusSimilarity,
      n: best
    })
    return [selectedContexts, tokens];
  };
}
