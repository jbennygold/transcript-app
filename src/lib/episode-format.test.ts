import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEpisodeId, parseEpisodeParam } from './episode-format';

test('parseEpisodeId parses a plain numeric id as a number', () => {
  assert.equal(parseEpisodeId('316'), 316);
  assert.equal(typeof parseEpisodeId('316'), 'number');
});

test('parseEpisodeId keeps a bonus id as a string', () => {
  assert.equal(parseEpisodeId('147b1'), '147b1');
  assert.equal(typeof parseEpisodeId('147b1'), 'string');
});

test('parseEpisodeId trims surrounding whitespace before parsing', () => {
  assert.equal(parseEpisodeId('  316  '), 316);
  assert.equal(parseEpisodeId(' 147b1 '), '147b1');
});

test('parseEpisodeId handles zero-padded and large numeric ids', () => {
  assert.equal(parseEpisodeId('007'), 7);
  assert.equal(parseEpisodeId('123456'), 123456);
});

test('parseEpisodeParam accepts plain and bonus ids, with or without the prefix', () => {
  assert.equal(parseEpisodeParam('316'), 316);
  assert.equal(parseEpisodeParam('episode_316'), 316);
  assert.equal(parseEpisodeParam('episode_01'), 1);
  assert.equal(parseEpisodeParam('147b1'), '147b1');
  assert.equal(parseEpisodeParam(' episode_147b1 '), '147b1');
});

test('parseEpisodeParam rejects anything that is not a whole episode id', () => {
  for (const raw of ['', '0', 'undefined', 'episode_', '147b', '147x1', 'b1', '../147', '147b1.json', '-5', '1.5']) {
    assert.equal(parseEpisodeParam(raw), null, raw);
  }
});
