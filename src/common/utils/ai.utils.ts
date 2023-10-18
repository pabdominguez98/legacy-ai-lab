export const calculatePriceToken = (
  inputTokens: number,
  outputTokens: number,
  model: string
): { finalPrice: number; totalTokens: number } => {
  const gpt3InputPrice = 0.003;
  const gpt3OutputPrice = 0.004;
  const gpt4InputPrice = 0.03;
  const gpt4OutputPrice = 0.06;
  const embeddings_ada = 0.0001;
  let finalPrice: number = 0;
  const totalTokens: number = inputTokens + outputTokens;

  if (model.toLowerCase().includes('gpt-3')) {
    finalPrice =
      (inputTokens / 1000) * gpt3InputPrice +
      (outputTokens / 1000) * gpt3OutputPrice;
  } else if (model.toLowerCase().includes('gpt-4')) {
    finalPrice =
      (inputTokens / 1000) * gpt4InputPrice +
      (outputTokens / 1000) * gpt4OutputPrice;
  } else if (model.toLowerCase().includes('embeddings')) {
    finalPrice = (inputTokens / 1000) * embeddings_ada;
  }
  return { finalPrice, totalTokens };
};
