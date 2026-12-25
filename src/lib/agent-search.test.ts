import test from 'node:test';
import assert from 'node:assert/strict';
import { runAgentSearch } from './agent-search';
import { getAnthropic } from './claude';

test('rejects when the model is unavailable, so callers fall back to standard search', async (t) => {
  process.env.ANTHROPIC_API_KEY = 'test-key';
  t.mock.method(console, 'error', () => {});
  const create = t.mock.method(getAnthropic().messages, 'create', async () => {
    throw new Error('model down');
  });

  await assert.rejects(runAgentSearch('anything'), /model down/);
  assert.equal(create.mock.callCount(), 2);
});
