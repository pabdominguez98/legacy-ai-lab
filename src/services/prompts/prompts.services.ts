// Obtain prompts in the correct language

import {
  enCatLocal,
  esCatLocal,
  enConLocal,
  esConLocal,
  enChatLocal,
  esChatLocal,
} from './prompts.locals';

import {
  CategoriesPromptLocal,
  ContextPromptLocal,
  ChatPromptLocal,
} from './prompts.interfaces';

export class PromptService {
  public getCategoryPrompts(leng: string): CategoriesPromptLocal {
    switch (leng) {
      case 'en':
        return enCatLocal;
      case 'es':
        return esCatLocal;
      default:
        throw new Error(`Invalid value for Language: ${leng}`);
    }
  }
  public getConPrompts(leng: string): ContextPromptLocal {
    switch (leng) {
      case 'en':
        return enConLocal;
      case 'es':
        return esConLocal;
      default:
        throw new Error(`Invalid value for Language: ${leng}`);
    }
  }
  public getChatPrompts(leng: string): ChatPromptLocal {
    switch (leng) {
      case 'en':
        return enChatLocal;
      case 'es':
        return esChatLocal;
      default:
        throw new Error(`Invalid value for Language: ${leng}`);
    }
  }
}
