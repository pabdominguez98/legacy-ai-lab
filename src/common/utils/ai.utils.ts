export class AIPriceService {
  
  calculatePriceToken = (
    inputTokens: number,
    outputTokens: number,
    model: string,
    isCustomKey: boolean = false
  ): { finalPrice: number; totalTokens: number } => {
    let finalPrice: number = 0;
    const totalTokens: number = inputTokens + outputTokens;
    const {inputPrice, outputPrice} = this.calculatePriceByModel(model, isCustomKey);
    finalPrice =
        (inputTokens / 1000) * inputPrice +
        (outputTokens / 1000) * outputPrice;
    return { finalPrice, totalTokens };
  };

  calculatePriceByModel(model: string, isCustomKey: boolean = false) {
    const gpt3InputPrice = 0.003;
    const gpt3OutputPrice = 0.004;
    const gpt4InputPrice = 0.03;
    const gpt4OutputPrice = 0.06;
    const embeddings_ada = 0.0001;
    const defaultPrice = Number(process.env.AI_DEFAULT_REQUEST_COST) ?? 0.0015;
    const defaultEmbeddingPrice = Number(process.env.AI_EMBEDDING_DEFAULT_REQUEST_COST) ?? 0.0001;
    
    if(isCustomKey && model.toLowerCase().includes('embeddings')) {
      return {inputPrice: defaultEmbeddingPrice, outputPrice: 0}; 
    }
    if(isCustomKey && !model.toLowerCase().includes('embeddings')) {
      return {inputPrice: defaultPrice, outputPrice: 0}; 
    }
    if (model.toLowerCase().includes('gpt-3')) {
      return {inputPrice: gpt3InputPrice, outputPrice: gpt3OutputPrice};
    } else if(model.toLowerCase().includes('gpt-4')) {
      return {inputPrice: gpt4InputPrice, outputPrice: gpt4OutputPrice};
    } else {
      return {inputPrice: embeddings_ada, outputPrice: 0};
    }
  }
}
