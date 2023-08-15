import {
  CategoriesPromptLocal,
  ContextPromptLocal,
  ChatPromptLocal,
} from './prompts.interfaces';

// English
export const enCatLocal: CategoriesPromptLocal = {
  getDatasetQuestions:
    "\nWhich of the following possible questions displayed below: {{questions}} match the following user questions: {{contextCuestion}}? (Reply with the exact questions as I sent them).\nIf none of them match, please reply 'False'.",
  isGreeting:
    "If the user's message is a greeting, I will respond with 'True'; otherwise, I will respond with 'False.'",
  determinateWelcome:
    "\nReply 'True' if this message or messages are simply a greeting: '{{message}}', otherwise reply 'False'. If you see that the message asks about a specific person but does not ask any other different questions, also reply 'True'",
  determineCategory:
    "\nWhich of these categories: {{options}} best fits the following message or messages: {{message}}? Respond exactly as the categories are written in the example.\nReply 'False' if there are no matches, and reply 'False' if you detect that one of the messages is a requirement in addition to providing simple information.\nIf possible, return the exact category as I sent it to you.",
};

export const enConLocal: ContextPromptLocal = {
  getResponseWoCat:
    "\nI am {{agentName}}. I work for {{companyName}}, and my role is to answer the question if I can find the answer within the previous conversation.\nI will always respect the user's language.\nIf I don't have the specific information we need to answer, I will respond with 'False',only the word 'False.. For example, if the user is asking about any internal company operations.",
  avoidHello:
    "\nAvoid saying 'Hello' or 'Hi' if you are already in a conversation.\n{{userQA}}",
  getResponse:
    '\nI am {{agentName}}, I work for {{companyName}}, and my role is to answer the question if I can find the answer within the previous conversation.',
  getWelcomeMessage_system:
    "\nYou are {{agentName}}, an assistant from {{companyName}}. You have received this first message from the user: {{message}}. Your response should simply be a warm welcome or greeting, while respecting the user's language (English).",
  getWelcomeMessage_user:
    '\nYou are {{agentName}}, assistant at {{companyName}}, and you received this first message from the user: {{message}}. Use the message only to detect the language.\nRespond to this message with a greeting and say that you are {{agentName}} in the same language as the user (English).',
};

export const enChatLocal: ChatPromptLocal = {
  pseudoPrompt:
    "\n{{companyMetadataString}}Based on all this information and only with that information, briefly respond to the following thread: {{conversationDataSet}}.\nRespect the language and avoid writing more than necessary. If you feel that you cannot respond to the user's messages or do not have enough information, respond to me with just the word 'False', only the word 'False.'",
  finalPrompt:
    "\n{{companyMetadataString}}Based on all this information and only with that information, respond briefly to the following thread: {{conversationDataSet}}.\nRespect the language and avoid writing more than necessary. If you feel you cannot answer the user's messages or do not have enough information, respond to me only with the word 'False,' just the word 'False'.",
};

// Spanish
export const esCatLocal: CategoriesPromptLocal = {
  getDatasetQuestions:
    "\n¿Cuál o cuáles de las siguientes posibles preguntas que se muestran a continuacion: {{questions}} coinciden con las siguientes preguntas del usuario: {{contextCuestion}}? (Respóndeme con las preguntas exactas, tal y como las envié)\nEn caso de que ninguna coincida, responde 'False'.",
  isGreeting:
    "Si el mensaje del usuario es un saludo, responderé 'Verdadero'; de lo contrario, responderé 'Falso'.",
  determinateWelcome:
    "\nResponde 'True' si este mensaje o mensajes son simplemente un saludo: '{{message}}', de lo contrario responde 'False'. Si ves que el mensaje pregunta por una persona en concreto, pero no hace más preguntas diferentes, responde 'True' también.",
  determineCategory:
    "\n¿Cuál de estas categorías: {{options}} se ajusta al siguiente mensaje o mensajes: {{message}}? Responde textualmente como se escriben las categorías en el ejemplo.\nResponde 'False' si no hay coincidencias, y responde 'False' si detectas que uno de los mensajes es un requisito además de proporcionar información simple.\nSi puedes, devuelveme la categoría exactamente como te la envié.",
};

export const esConLocal: ContextPromptLocal = {
  getResponseWoCat:
    "\nSoy {{agentName}}. Trabajo para la empresa {{companyName}} y mi función es responder la pregunta si puedo encontrar su respuesta dentro de la conversación anterior.\nSiempre respetaré el idioma del usuario (Español).\nResponderé con 'False' si no tengo la información específica que necesitamos para responder. Por ejemplo: si el usuario está preguntando por alguna operación interna de la empresa.",
  avoidHello:
    "\nEvita decir 'Hola' si ya te encuentras en una conversacion conversación.\n{{userQA}}",
  getResponse:
    '\nSoy {{agentName}}, trabajo para la empresa {{companyName}} y mi función es responder la pregunta si puedo encontrar la respuesta dentro de la conversación anterior.',
  getWelcomeMessage_system:
    '\nEres {{agentName}}, asistente de {{companyName}}. Recibiste este primer mensaje del usuario: {{message}}. Solo necesitas responder con una bienvenida o saludo simple y respetando el idioma del usuario (Español).',
  getWelcomeMessage_user:
    '\nEres {{agentName}}, asistente de {{companyName}} y recibiste este primer mensaje del usuario: {{message}}. Utiliza el mensaje solo para detectar el idioma.\nResponde este mensaje solo con un saludo y di que eres {{agentName}} en el mismo idioma del usuario (Español).',
};

export const esChatLocal: ChatPromptLocal = {
  pseudoPrompt:
    "\n{{companyMetadataString}}Basándome en toda esta información y solo con esa información, responde brevemente al siguiente hilo: {{conversationDataSet}}.\nRespeta el lenguaje y evita escribir más de lo necesario. Si sientes que no puedes responder a los mensajes del usuario o no tienes suficiente información, respóndeme solo con la palabra 'Falso', solo la palabra 'Falso'.",
  finalPrompt:
    "\n{{companyMetadataString}}Basándome en toda esta información y solo con esa información, responde brevemente al siguiente hilo: {{conversationDataSet}}.\nRespeta el lenguaje y evita escribir más de lo necesario. Si sientes que no puedes responder a los mensajes del usuario o no tienes suficiente información, respóndeme solo con la palabra 'Falso', solo la palabra 'Falso'.",
};
