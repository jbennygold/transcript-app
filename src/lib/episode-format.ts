export type EpisodeId = number | string;

/**
 * Parse a raw episode identifier string into an EpisodeId.
 * Numeric ids become numbers ("316" → 316); bonus ids stay strings ("147b1" → "147b1").
 * Metadata lookups compare with strict equality, so the type must match how the id is stored.
 */
export function parseEpisodeId(raw: string): EpisodeId {
  const trimmed = raw.trim();
  return /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : trimmed;
}

/**
 * Parse an episode id from a URL param or CLI argument, with or without the
 * "episode_" prefix ("episode_316" → 316, "147b1" → "147b1").
 * Returns null for anything that isn't a whole episode id, so a caller can never
 * act on the wrong episode by reading only the leading digits of a bonus id.
 */
export function parseEpisodeParam(raw: string): EpisodeId | null {
  const id = raw.trim().replace(/^episode_/, '');
  if (!/^\d+(b\d+)?$/.test(id)) return null;
  return parseEpisodeId(id) || null;
}

/**
 * Extract numeric sort key from an episode identifier.
 * Regular episodes: 42 → 42, Bonus episodes: "49b1" → 49.01, "49b2" → 49.02
 */
export function episodeSortKey(episode: EpisodeId): number {
  if (typeof episode === 'number') return episode;
  const match = episode.match(/^(\d+)b(\d+)$/);
  if (match) return parseInt(match[1], 10) + parseInt(match[2], 10) * 0.01;
  return 0;
}

/**
 * Check if an episode identifier represents a bonus episode.
 */
export function isBonusEpisode(episode: EpisodeId): boolean {
  if (typeof episode === 'string') return true;
  return episode === 0;
}

export function formatEpisodeLabel(season: number, episode: EpisodeId): string {
  if (typeof episode === 'string') {
    return `S${season} Bonus`;
  }
  if (episode === 0) {
    return `S${season} Bonus`;
  }
  return `S${season}E${episode}`;
}

export function formatEpisodeDescriptor(season: number, episode: EpisodeId): string {
  if (typeof episode === 'string') {
    return `Season ${season}, Bonus episode`;
  }
  if (episode === 0) {
    return `Season ${season}, Bonus episode`;
  }
  return `Season ${season}, Episode ${episode}`;
}
