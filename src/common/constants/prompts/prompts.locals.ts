import { IPromptLocal } from "./prompts.interfaces";

export const enLocal: IPromptLocal = {
    getDatasetQuestions: 'Which one or more of the next possible questions: {{questions}} matches with the next user questions?: {{contextCuestion}}. (Answer me with the exact questions like i sent)' +
    '\nin case of no one answer me "False"',
    determinateWelcome: 'Answer "True" if these message or messages only Greeting: "{{message}}", otherwise answer "False". If you see that the message ask for the person is answering, but no more different questions, answer "True" too'
}

export const esLocal: IPromptLocal = {
    getDatasetQuestions: '',
    determinateWelcome: '',
}