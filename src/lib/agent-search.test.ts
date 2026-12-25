import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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

test('only answers with no sources and no transcript read get the limited-evidence note', async (t) => {
  // A local stand-in for Blob holding one transcript.
  const server = createServer((req, res) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const body = req.url?.startsWith('/file')
      ? { episode_number: 7, episode_name: 'Test', dialogues: [{ name: 'Haitch', timestamp: '00:01', text: 'Bye.' }] }
      : { hasMore: false, blobs: [{ url: `${base}/file`, downloadUrl: `${base}/file`, pathname: 'transcripts/episode_7.json', size: 1, uploadedAt: new Date(0).toISOString() }] };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  process.env.VERCEL_BLOB_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test_test';
  t.mock.method(console, 'log', () => {});

  const search = async (episode: number) => {
    const replies = [
      { stop_reason: 'tool_use', usage: {}, content: [{ type: 'tool_use', id: 't1', name: 'read_episode_transcript', input: { episode_number: episode } }] },
      { stop_reason: 'end_turn', usage: {}, content: [{ type: 'text', text: 'Answer.' }] },
    ];
    const create = t.mock.method(getAnthropic().messages, 'create', async () => replies.shift());
    const result = await runAgentSearch('how does it end');
    create.mock.restore();
    return result;
  };

  const found = await search(7);
  assert.equal(found.answer, 'Answer.');
  assert.equal(found.fallbackReason, null);

  const missing = await search(999);
  assert.match(missing.answer, /limited evidence/);
  assert.equal(missing.fallbackReason, 'weak_evidence');
});
