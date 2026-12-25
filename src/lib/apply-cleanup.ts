import type { DialogueEntry } from '@/types/transcript';
import type { CleanupChange } from '@/app/api/cleanup-transcript/route';

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** Start offsets where `needle` appears in `text` without cutting a word in half. */
function findWholeMatches(text: string, needle: string): number[] {
  const starts: number[] = [];
  if (!needle) return starts;
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    const cutsStart = at > 0 && WORD_CHAR.test(text[at - 1]) && WORD_CHAR.test(needle[0]);
    const cutsEnd = end < text.length && WORD_CHAR.test(text[end]) && WORD_CHAR.test(needle[needle.length - 1]);
    if (!cutsStart && !cutsEnd) starts.push(at);
  }
  return starts;
}

/**
 * Apply accepted cleanup changes without mutating the input. The model often
 * quotes only the words it wants to fix, so a text change replaces `oldValue`
 * inside the turn, never the whole turn. A change whose `oldValue` isn't found
 * exactly once is returned in `skipped`.
 */
export function applyCleanupChanges(
  dialogues: DialogueEntry[],
  changes: CleanupChange[],
): { dialogues: DialogueEntry[]; skipped: CleanupChange[] } {
  const updated = [...dialogues];
  const skipped: CleanupChange[] = [];

  for (const change of changes) {
    const turn = updated[change.index];
    if (!turn) {
      skipped.push(change);
      continue;
    }
    if (change.field === 'name') {
      updated[change.index] = { ...turn, name: change.newValue };
      continue;
    }
    const matches = findWholeMatches(turn.text, change.oldValue);
    if (matches.length !== 1) {
      skipped.push(change);
      continue;
    }
    const [start] = matches;
    updated[change.index] = {
      ...turn,
      text: turn.text.slice(0, start) + change.newValue + turn.text.slice(start + change.oldValue.length),
    };
  }

  return { dialogues: updated, skipped };
}
