import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCleanupChanges } from './apply-cleanup';
import type { CleanupChange } from '@/app/api/cleanup-transcript/route';

const turn = (text: string) => ({ name: 'Speaker A', timestamp: '00:00:01', text });
const textChange = (oldValue: string, newValue: string, index = 0): CleanupChange => ({
  index, type: 'spelling', field: 'text', oldValue, newValue, reason: '',
});

test('a fragment fix keeps the rest of the turn', () => {
  const input = [turn('So Arlie Ermy was a real drill instructor.')];
  const { dialogues, skipped } = applyCleanupChanges(input, [textChange('Arlie Ermy', 'R. Lee Ermey')]);
  assert.equal(dialogues[0].text, 'So R. Lee Ermey was a real drill instructor.');
  assert.deepEqual(skipped, []);
  assert.equal(input[0].text, 'So Arlie Ermy was a real drill instructor.');
});

test('a whole-turn fix replaces the turn', () => {
  const { dialogues } = applyCleanupChanges([turn('welcome to Dunepod.')], [textChange('welcome to Dunepod.', 'Welcome to Dune Pod.')]);
  assert.equal(dialogues[0].text, 'Welcome to Dune Pod.');
});

test('several fixes in one turn all apply', () => {
  const { dialogues, skipped } = applyCleanupChanges(
    [turn('Llewelyn Moss and Deputy Wendall')],
    [textChange('Llewelyn', 'Llewellyn'), textChange('Wendall', 'Wendell')],
  );
  assert.equal(dialogues[0].text, 'Llewellyn Moss and Deputy Wendell');
  assert.deepEqual(skipped, []);
});

test('missing, repeated, empty and out-of-range targets are skipped', () => {
  const input = [turn('Dunepod loves Dunepod')];
  const changes = [
    textChange('Kubrik', 'Kubrick'),
    textChange('Dunepod', 'Dune Pod'),
    textChange('', 'Dune Pod'),
    textChange('Dunepod', 'Dune Pod', 5),
  ];
  const { dialogues, skipped } = applyCleanupChanges(input, changes);
  assert.deepEqual(dialogues, input);
  assert.deepEqual(skipped, changes);
});

test('a match inside a longer word does not count', () => {
  const { dialogues } = applyCleanupChanges([turn('Iand and Ian')], [textChange('Ian', 'Iain')]);
  assert.equal(dialogues[0].text, 'Iand and Iain');
});

test('replacement text is inserted literally', () => {
  const { dialogues } = applyCleanupChanges([turn('it cost five bucks')], [textChange('five bucks', "$& $'5")]);
  assert.equal(dialogues[0].text, "it cost $& $'5");
});

test('a name change leaves the text alone', () => {
  const { dialogues } = applyCleanupChanges([turn('Hello')], [
    { index: 0, type: 'speaker', field: 'name', oldValue: 'Speaker A', newValue: 'Jason', reason: '' },
  ]);
  assert.deepEqual(dialogues[0], { ...turn('Hello'), name: 'Jason' });
});
