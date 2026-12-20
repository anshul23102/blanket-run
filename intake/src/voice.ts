// Voice in (Telegram OGG/Opus → S3 → Transcribe hi-IN) and voice out (Polly Kajal → Ogg Opus voice note).
// Privacy: object keys carry no chat id; the audio and transcript are deleted as soon as the text is read
// (the bucket's 7-day lifecycle is the backstop), and the Transcribe job record is deleted too.
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import {
  TranscribeClient, StartTranscriptionJobCommand, GetTranscriptionJobCommand, DeleteTranscriptionJobCommand,
  type StartTranscriptionJobCommandInput,
} from '@aws-sdk/client-transcribe';
import { PollyClient, SynthesizeSpeechCommand, type SynthesizeSpeechCommandInput } from '@aws-sdk/client-polly';

type Sender = { send(cmd: unknown): Promise<any> }; // eslint-disable-line @typescript-eslint/no-explicit-any

export function jobName(seed: string): string {
  const clean = seed.replace(/[^0-9a-zA-Z._-]/g, '-').slice(0, 120);
  return `br-${clean}-${Date.now().toString(36)}`;
}

export function startJobInput(bucket: string, key: string, name: string): StartTranscriptionJobCommandInput {
  return {
    TranscriptionJobName: name,
    LanguageCode: 'hi-IN',
    MediaFormat: 'ogg',
    Media: { MediaFileUri: `s3://${bucket}/${key}` },
    OutputBucketName: bucket,
    OutputKey: `transcripts/${name}.json`,
  };
}

export function parseTranscript(json: string): string {
  try {
    const d = JSON.parse(json) as { results?: { transcripts?: { transcript?: string }[] } };
    return (d.results?.transcripts ?? []).map((x) => x.transcript ?? '').join(' ').trim();
  } catch {
    return '';
  }
}

export interface TranscribeOpts {
  id: string;
  bucket?: string;
  s3?: Sender;
  transcribe?: Sender;
  sleep?: (ms: number) => Promise<void>;
  pollMs?: number;
  maxWaitMs?: number;
}

/** The SDK default waits without limit; a hung socket must not hold the Lambda to its 120 s timeout. */
const AWS_TIMEOUTS = { connectionTimeout: 3_000, requestTimeout: 15_000 };

/** OGG bytes → Hindi transcript ('' when Transcribe fails or times out). */
export async function transcribe(ogg: Uint8Array, opts: TranscribeOpts): Promise<string> {
  const bucket = opts.bucket ?? process.env.VOICE_BUCKET;
  if (!bucket) throw new Error('VOICE_BUCKET is not set');
  const region = process.env.AWS_REGION ?? 'ap-south-1';
  const s3 = opts.s3 ?? new S3Client({ region, requestHandler: AWS_TIMEOUTS });
  const tr = opts.transcribe ?? new TranscribeClient({ region, requestHandler: AWS_TIMEOUTS });
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const pollMs = opts.pollMs ?? 2000;
  const maxPolls = Math.ceil((opts.maxWaitMs ?? 90_000) / pollMs);

  const name = jobName(opts.id);
  const key = `voice/${name}.ogg`;
  const input = startJobInput(bucket, key, name);
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: ogg, ContentType: 'audio/ogg' }));
  try {
    await tr.send(new StartTranscriptionJobCommand(input));
    for (let i = 0; i < maxPolls; i++) {
      const r = await tr.send(new GetTranscriptionJobCommand({ TranscriptionJobName: name }));
      const status = r?.TranscriptionJob?.TranscriptionJobStatus;
      if (status === 'COMPLETED') {
        const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: input.OutputKey! }));
        return parseTranscript((await obj?.Body?.transformToString?.()) ?? '');
      }
      if (status === 'FAILED') return '';
      await sleep(pollMs);
    }
    return '';
  } finally {
    await Promise.allSettled([
      s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })),
      s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: input.OutputKey! })),
      tr.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: name })),
    ]);
  }
}

export function speechInput(text: string, voice: 'Kajal' | 'Aditi' = 'Kajal'): SynthesizeSpeechCommandInput {
  return {
    Text: text.slice(0, 1500),
    VoiceId: voice,
    Engine: voice === 'Kajal' ? 'neural' : 'standard',
    LanguageCode: 'hi-IN',
    OutputFormat: 'ogg_opus', // plays as a native Telegram voice bubble
    SampleRate: '48000',
  };
}

/** Hindi text → Ogg Opus bytes. Kajal (neural) first, Aditi (standard) as fallback. */
export async function speak(textHi: string, opts: { polly?: Sender } = {}): Promise<Uint8Array> {
  const polly = opts.polly ?? new PollyClient({ region: process.env.POLLY_REGION ?? process.env.AWS_REGION ?? 'ap-south-1', requestHandler: AWS_TIMEOUTS });
  let lastErr: unknown;
  for (const voice of ['Kajal', 'Aditi'] as const) {
    try {
      const r = await polly.send(new SynthesizeSpeechCommand(speechInput(textHi, voice)));
      return await r.AudioStream.transformToByteArray();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
