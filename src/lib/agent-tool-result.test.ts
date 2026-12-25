import test from 'node:test';
import assert from 'node:assert/strict';
import {
  limitToolResult,
  MAX_TOOL_RESULT_CHARS,
  MAX_TRANSCRIPT_CHARS_PER_SEARCH,
} from './agent-tool-result';

test('returns a whole transcript, including its ending', () => {
  const transcript = 'x'.repeat(200_000) + 'THE END';
  const out = limitToolResult('read_episode_transcript', transcript, 0);
  assert.equal(out.content, transcript);
  assert.equal(out.transcriptCharsUsed, transcript.length);
});

test('refuses a transcript past the budget rather than cutting it', () => {
  const out = limitToolResult('read_episode_transcript', 'x'.repeat(100), MAX_TRANSCRIPT_CHARS_PER_SEARCH - 50);
  assert.match(out.content, /not returned/);
  assert.equal(out.transcriptCharsUsed, MAX_TRANSCRIPT_CHARS_PER_SEARCH - 50);
});

test('still truncates long grep results', () => {
  const out = limitToolResult('grep_transcripts', 'x'.repeat(MAX_TOOL_RESULT_CHARS + 10), 0);
  assert.match(out.content, /truncated, 10 chars omitted/);
  assert.equal(out.transcriptCharsUsed, 0);
});
