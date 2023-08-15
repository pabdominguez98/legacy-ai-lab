export interface CategoriesPromptLocal {
    getDatasetQuestions: string;
    isGreeting: string;
    determinateWelcome: string;
    determineCategory: string;
}

export interface ContextPromptLocal {
    getResponseWoCat: string;
    avoidHello: string;
    getResponse: string;
    getWelcomeMessage_system: string;
    getWelcomeMessage_user: string;
}

export interface ChatPromptLocal {
    pseudoPrompt: string;
    finalPrompt: string;
}
