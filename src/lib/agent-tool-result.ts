/** Cap for search-style tool results; the model can narrow these with a better query. */
export const MAX_TOOL_RESULT_CHARS = 15_000;

/**
 * Total transcript text one search may read (about 3-4 typical episodes).
 * Keeps the conversation inside the model's context window.
 */
export const MAX_TRANSCRIPT_CHARS_PER_SEARCH = 400_000;

/**
 * Fit a tool result into the agent's context. Whole transcripts are never cut:
 * a partial one looks complete to the model, so past the budget it is told to
 * grep instead.
 */
export function limitToolResult(
  toolName: string,
  result: string,
  transcriptCharsUsed: number,
): { content: string; transcriptCharsUsed: number } {
  if (toolName === 'read_episode_transcript') {
    const total = transcriptCharsUsed + result.length;
    if (total > MAX_TRANSCRIPT_CHARS_PER_SEARCH) {
      return {
        content: 'Transcript not returned: this search has already read as much full transcript text as it can hold. Use grep_transcripts to find specific passages instead.',
        transcriptCharsUsed,
      };
    }
    return { content: result, transcriptCharsUsed: total };
  }

  if (result.length > MAX_TOOL_RESULT_CHARS) {
    return {
      content: result.slice(0, MAX_TOOL_RESULT_CHARS)
        + `\n\n[... truncated, ${result.length - MAX_TOOL_RESULT_CHARS} chars omitted. Use more specific patterns or speaker_filter to narrow results.]`,
      transcriptCharsUsed,
    };
  }
  return { content: result, transcriptCharsUsed };
}
