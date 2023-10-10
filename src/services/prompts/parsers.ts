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
    return { reasoning, action, response: responseFinal };
  } catch (error) {
    return {
      reasoning: null,
      action: null,
      response: null,
    };
  }
}
