import { NextRequest, NextResponse } from 'next/server';
import { checkAuth } from '@/lib/podreview-auth';
import { parseEpisodeParam } from '@/lib/episode-format';
import { triggerRebuild } from '@/lib/trigger-rebuild';

/**
 * POST /api/rebuild
 * Trigger the ingest-episode GitHub Actions workflow for a specific episode.
 * Body: { episode: number | string }
 */
export async function POST(request: NextRequest) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let episode: string;
  try {
    const body = await request.json();
    episode = String(body.episode);
    if (parseEpisodeParam(episode) === null) {
      return NextResponse.json(
        { error: 'Missing or invalid episode number in request body' },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body — expected { episode: number | string }' },
      { status: 400 },
    );
  }

  const result = await triggerRebuild(episode);
  if (!result.ok) {
    const status = result.error === 'GITHUB_PAT not configured' ? 500 : (result.status ?? 500);
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ success: true, episode });
}

/**
 * GET /api/rebuild
 * Check if rebuild is configured
 */
export async function GET() {
  const isConfigured = !!process.env.GITHUB_PAT;

  return NextResponse.json({
    configured: isConfigured,
    message: isConfigured
      ? 'Ingest workflow trigger is configured'
      : 'GITHUB_PAT not set',
  });
}
