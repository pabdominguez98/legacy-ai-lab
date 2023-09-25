export interface CategoriesPromptLocal {
  getDatasetQuestions: string;
  determinateWelcome: string;
  determineCategory: string;
  determineLanguage: string;
  determinateGoodbye: string;
}

export interface ContextPromptLocal {
  getResponseInstruction: string;
  getWelcomeMessage_system: string;
  getWelcomeMessageWithCategory: string;
  getAwaitAgentResponse: string;
}

export interface ChatPromptLocal {
  postProcessInstruction: string;
}
