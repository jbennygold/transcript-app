import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { Transcript } from '@/types/transcript';
import {
  loadTranscriptForUpdate,
  saveTranscript as saveBlobTranscript,
  loadRawTranscript,
  StaleTranscriptError,
} from '@/lib/blob-storage';
import { parseEpisodeParam } from '@/lib/episode-format';
import { checkAuth } from '@/lib/podreview-auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ episode: string }> }
) {
  const { episode } = await params;
  const episodeNumber = parseEpisodeParam(episode);

  if (episodeNumber !== null) {
    try {
      const blobTranscript = await loadTranscriptForUpdate(episodeNumber);
      if (blobTranscript) {
        return NextResponse.json(blobTranscript, {
          headers: {
            'Cache-Control': 'no-store, must-revalidate',
          },
        });
      }
    } catch (error) {
      // The editors save back what they load, so never hand them an old version.
      if (error instanceof StaleTranscriptError) {
        return NextResponse.json(
          { error: 'The latest version of this transcript is not available yet. Try again in a minute.' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      console.error('Failed to load transcript:', error);
      return NextResponse.json(
        { error: 'Could not load the transcript. Try again.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  return NextResponse.json({ error: 'Transcript not found' }, { status: 404 });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ episode: string }> }
) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { episode } = await params;
  if (parseEpisodeParam(episode) === null) {
    return NextResponse.json({ error: 'Invalid episode number' }, { status: 400 });
  }
  const transcript: Transcript = await request.json();

  const storage: string[] = [];

  // Try to save to filesystem (for local development)
  const filePath = path.join(process.cwd(), 'transcripts', `episode_${episode.replace(/^episode_/, '')}.json`);
  try {
    fs.writeFileSync(filePath, JSON.stringify(transcript, null, 2), 'utf-8');
    storage.push('filesystem');
  } catch {
    // Filesystem is read-only (production), that's fine
  }

  // Always save to Blob storage to keep it in sync
  try {
    await saveBlobTranscript(transcript);
    storage.push('blob');
  } catch (error) {
    console.error('Failed to save transcript to blob:', error);
    // If filesystem save succeeded, still return success
    if (storage.length > 0) {
      return NextResponse.json({ success: true, storage: storage.join('+'), blobError: true });
    }
    return NextResponse.json(
      { error: 'Failed to save transcript' },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, storage: storage.join('+') });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ episode: string }> }
) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { episode } = await params;
  const episodeNumber = parseEpisodeParam(episode);

  if (episodeNumber === null) {
    return NextResponse.json({ error: 'Invalid episode number' }, { status: 400 });
  }

  // Restore from the raw (unmapped) transcript. Never delete here: without a
  // raw copy, the mapped transcript may be the only one left.
  let rawTranscript: Transcript | null;
  try {
    rawTranscript = await loadRawTranscript(episodeNumber);
    if (rawTranscript) await saveBlobTranscript(rawTranscript);
  } catch (error) {
    console.error('Failed to reset transcript:', error);
    return NextResponse.json(
      { error: 'Could not restore the original transcript. Try again.' },
      { status: 502 }
    );
  }

  if (!rawTranscript) {
    return NextResponse.json(
      { error: 'No original transcript is saved for this episode, so it cannot be reset. Nothing was changed.' },
      { status: 404 }
    );
  }

  // Also overwrite filesystem if writable (local dev)
  const filePath = path.join(process.cwd(), 'transcripts', `episode_${episodeNumber}.json`);
  try {
    fs.writeFileSync(filePath, JSON.stringify(rawTranscript, null, 2), 'utf-8');
  } catch {
    // Read-only filesystem (production) — fine, Blob is the source of truth
  }

  return NextResponse.json({
    success: true,
    episode: episodeNumber,
    action: 'restored_raw',
    speakers: Array.from(new Set(rawTranscript.dialogues.map(d => d.name))),
  });
}
