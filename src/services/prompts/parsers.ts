export function parseAIResponseThinking(response: string): {
  reasoning: string | null;
  action: string | null;
  response: string | null;
} {
  try {
    const responseParts = response.split('Reasoning:');
    const responseParts2 = responseParts[1].split('Action:');
    const responseParts3 = responseParts2[1].split('Response:');
    const reasoning = responseParts2[0].trim();
    const action = responseParts3[0].trim();
    const responseFinal = responseParts3[1].trim().replace(/\\n/g, '\n');
    if (response.includes('<ASSIGN_ANOTHER_AGENT>')) {
      return {
        reasoning: null,
        action: null,
        response: null,
      };
    }
    return { reasoning, action, response: responseFinal };
  } catch (error) {
    return {
      reasoning: null,
      action: null,
      response: null,
    };
  }
}

export function parseAIResponseQuestions(response: string): {
  reasoning: string | null,
  questions: string[] | false
} {
  try {
    const reasoningMatch = response.match(/Reasoning:(.*?)Response:/s);
    let questionsMatch = response.match(/Response:(.*)/s);
    const reasoning = reasoningMatch ? reasoningMatch[1].trim() : '';
    let questions = questionsMatch ? JSON.parse(questionsMatch[1]) : [];

    if (reasoning === '' && questions.length === 0) {
      return { reasoning: null, questions: false };
    }

    return { reasoning, questions };
  } catch (error) {
    console.error('Error parsing JSON question response. No questions selected.');
    return { reasoning: null, questions: false };
  }
}
