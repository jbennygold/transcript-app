import { NextRequest, NextResponse } from 'next/server';
import { AssemblyAI } from 'assemblyai';
import { saveTranscriptionJob } from '@/lib/blob-storage';
import { parseEpisodeParam } from '@/lib/episode-format';
import { checkAuth } from '@/lib/podreview-auth';
import { getKeytermsPrompt } from '@/lib/lexicon';
import {
  SPEECH_MODELS,
  MIN_SPEAKERS_EXPECTED,
  MAX_SPEAKERS_EXPECTED,
} from '@/lib/transcription-config';

const client = new AssemblyAI({
  apiKey: process.env.ASSEMBLYAI_API_KEY || '',
});

/**
 * POST /api/transcribe
 * Start a transcription job for an audio file already uploaded to Blob
 *
 * Body (JSON):
 * - audioUrl: URL of the audio file in Vercel Blob
 * - episodeNumber: number or bonus id ("147b1")
 * - episodeName: string
 */
export async function POST(request: NextRequest) {
  if (!checkAuth(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    if (!process.env.ASSEMBLYAI_API_KEY) {
      return NextResponse.json(
        { error: 'AssemblyAI API key not configured' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { audioUrl, episodeName } = body;
    const episodeNumber = parseEpisodeParam(String(body.episodeNumber ?? ''));

    if (!audioUrl) {
      return NextResponse.json(
        { error: 'Audio URL is required' },
        { status: 400 }
      );
    }

    if (episodeNumber === null) {
      return NextResponse.json(
        { error: 'A valid episode number is required' },
        { status: 400 }
      );
    }

    if (!episodeName) {
      return NextResponse.json(
        { error: 'Episode name is required' },
        { status: 400 }
      );
    }

    // Construct webhook URL
    const baseUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    const webhookUrl = `${baseUrl}/api/transcribe/webhook`;

    // Build keyterms prompt for Universal-3 Pro
    const keytermsPrompt = getKeytermsPrompt();
    console.log(`Using keyterms prompt (${keytermsPrompt.length} terms)`);

    // Start transcription with AssemblyAI Universal-3 Pro
    const transcriptResponse = await client.transcripts.submit({
      audio_url: audioUrl,
      speech_models: [...SPEECH_MODELS],
      speaker_labels: true,
      speaker_options: {
        min_speakers_expected: MIN_SPEAKERS_EXPECTED,
        max_speakers_expected: MAX_SPEAKERS_EXPECTED,
      },
      webhook_url: webhookUrl,
      keyterms_prompt: keytermsPrompt,
    } as Record<string, unknown> as Parameters<typeof client.transcripts.submit>[0]);

    const jobId = transcriptResponse.id;

    // Save job metadata to Blob storage
    await saveTranscriptionJob(jobId, {
      episodeNumber,
      episodeName,
      status: 'processing',
      audioUrl,
    });

    return NextResponse.json({
      jobId,
      status: 'processing',
      message: 'Transcription started. Poll /api/transcribe/status/[jobId] for updates.',
    });
  } catch (error) {
    console.error('Transcription error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Transcription failed' },
      { status: 500 }
    );
  }
}
