import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchBlobJson } from './blob-storage';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ETAG = '"new"';

/** Serve these copies in order, repeating the last one. */
function serve(...copies: { body: string; etag: string; lastModified?: string }[]) {
  let call = 0;
  globalThis.fetch = (async () => {
    const copy = copies[Math.min(call++, copies.length - 1)];
    return new Response(copy.body, {
      headers: { etag: copy.etag, 'last-modified': copy.lastModified ?? 'Fri, 25 Dec 2026 12:00:30 GMT' },
    });
  }) as typeof fetch;
}

test('same-size copy with another etag is not fresh', async () => {
  serve({ body: '"teh"', etag: 'W/"old"' });
  const result = await fetchBlobJson('https://blob.test/x', 5, 'fast', ETAG);
  assert.deepEqual(result, { data: 'teh', fresh: false });
});

test('retries until the CDN serves the listed etag', async () => {
  serve({ body: '"teh"', etag: 'W/"old"' }, { body: '"the"', etag: 'W/"new"' });
  const result = await fetchBlobJson('https://blob.test/x', 5, 'fast', ETAG);
  assert.deepEqual(result, { data: 'the', fresh: true });
});

test('current copy with an old Last-Modified is fresh', async () => {
  serve({ body: '"the"', etag: 'W/"new"', lastModified: 'Thu, 01 Jan 2026 00:00:00 GMT' });
  const result = await fetchBlobJson('https://blob.test/x', 5, 'fast', ETAG);
  assert.deepEqual(result, { data: 'the', fresh: true });
});

test('wrong size is not fresh, whatever the etag', async () => {
  serve({ body: '"old"', etag: 'W/"new"' });
  const result = await fetchBlobJson('https://blob.test/x', 9, 'fast', ETAG);
  assert.equal(result?.fresh, false);
});

test('without an etag, only the size is checked', async () => {
  serve({ body: '"teh"', etag: 'W/"old"' });
  const result = await fetchBlobJson('https://blob.test/x', 5);
  assert.equal(result?.fresh, true);
});
