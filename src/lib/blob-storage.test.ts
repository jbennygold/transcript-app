import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchBlobJson } from './blob-storage';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const UPLOADED = new Date('2026-12-25T12:00:00.000Z');
const BEFORE = 'Fri, 25 Dec 2026 11:59:30 GMT';
const AFTER = 'Fri, 25 Dec 2026 12:00:30 GMT';

/** Serve these copies in order, repeating the last one. */
function serve(...copies: { body: string; lastModified: string }[]) {
  let call = 0;
  globalThis.fetch = (async () => {
    const copy = copies[Math.min(call++, copies.length - 1)];
    return new Response(copy.body, { headers: { 'last-modified': copy.lastModified } });
  }) as typeof fetch;
}

test('same-size copy cached before the upload is not fresh', async () => {
  serve({ body: '"teh"', lastModified: BEFORE });
  const result = await fetchBlobJson('https://blob.test/x', 5, 'fast', UPLOADED);
  assert.deepEqual(result, { data: 'teh', fresh: false });
});

test('retries until the CDN serves a copy newer than the upload', async () => {
  serve({ body: '"teh"', lastModified: BEFORE }, { body: '"the"', lastModified: AFTER });
  const result = await fetchBlobJson('https://blob.test/x', 5, 'fast', UPLOADED);
  assert.deepEqual(result, { data: 'the', fresh: true });
});

test('wrong size is not fresh, whenever it was cached', async () => {
  serve({ body: '"old"', lastModified: AFTER });
  const result = await fetchBlobJson('https://blob.test/x', 9, 'fast', UPLOADED);
  assert.equal(result?.fresh, false);
});

test('without uploadedAt, only the size is checked', async () => {
  serve({ body: '"teh"', lastModified: BEFORE });
  const result = await fetchBlobJson('https://blob.test/x', 5);
  assert.equal(result?.fresh, true);
});
