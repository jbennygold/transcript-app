import type { Transcript } from '@/types/transcript';

const RETRY_MS = 2_000;
const GIVE_UP_MS = 90_000;

/**
 * Load a transcript in the browser. Just after an edit, storage can still serve
 * the previous version, and the API answers 503 rather than return it. Keep
 * trying until the current version arrives, calling `onWait` on each retry.
 */
export async function fetchTranscript(
  episode: string,
  { onWait, signal }: { onWait?: () => void; signal?: AbortSignal } = {}
): Promise<Transcript> {
  const giveUpAt = Date.now() + GIVE_UP_MS;
  while (true) {
    const response = await fetch(`/api/transcripts/${episode}`, { signal });
    if (response.ok) return response.json();
    if (response.status !== 503 || Date.now() >= giveUpAt) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'Failed to load transcript');
    }
    onWait?.();
    await new Promise(resolve => setTimeout(resolve, RETRY_MS));
    signal?.throwIfAborted();
  }
}
