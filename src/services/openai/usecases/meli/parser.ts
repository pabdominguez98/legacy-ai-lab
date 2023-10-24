export function meliParser(aiMessage: string): {
  reasoning: string | null;
  action: string | null;
  response: string | null;
  isSuggestion: boolean;
} {
  const reasoningMatch = aiMessage.match(/Reasoning:(.*?)(Action:|$)/s);
  const actionMatch = aiMessage.match(/Action:(.*?)(Response:|$)/s);
  const responseMatch = aiMessage.match(
    /Response:(.*?)(<SUGGESTION_ANSWER>|$)/s
  );

  const reasoning = reasoningMatch ? reasoningMatch[1].trim() : null;
  const action = actionMatch ? actionMatch[1].trim() : null;
  const response = responseMatch ? responseMatch[1].trim() : null;
  const containsSuggestion = aiMessage.includes('<SUGGESTION_ANSWER>');

  return {
    reasoning,
    action,
    response,
    isSuggestion: containsSuggestion,
  };
}
