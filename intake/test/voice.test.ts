import { describe, it, expect } from 'vitest';
import { transcribe, speak, jobName, parseTranscript, speechInput, startJobInput } from '../src/voice.js';
import { t, confirmCard, savedText, HELPLINE_HI } from '../src/i18n.js';

describe('voice helpers', () => {
  it('makes a valid Transcribe job name', () => {
    const n = jobName('tg 123/45');
    expect(n).toMatch(/^[0-9a-zA-Z._-]+$/);
    expect(n.length).toBeLessThanOrEqual(200);
  });

  it('builds a hi-IN ogg job that writes the transcript back to the voice bucket', () => {
    const input = startJobInput('b', 'voice/x.ogg', 'job1');
    expect(input).toMatchObject({
      TranscriptionJobName: 'job1', LanguageCode: 'hi-IN', MediaFormat: 'ogg',
      Media: { MediaFileUri: 's3://b/voice/x.ogg' }, OutputBucketName: 'b', OutputKey: 'transcripts/job1.json',
    });
  });

  it('parses the Transcribe JSON', () => {
    expect(parseTranscript(JSON.stringify({ results: { transcripts: [{ transcript: ' तीस कंबल ' }] } }))).toBe('तीस कंबल');
    expect(parseTranscript('{}')).toBe('');
    expect(parseTranscript('not json')).toBe('');
  });

  it('asks Polly for Kajal neural hi-IN as an Ogg Opus voice note', () => {
    expect(speechInput('तीस कंबल')).toMatchObject({ VoiceId: 'Kajal', Engine: 'neural', LanguageCode: 'hi-IN', OutputFormat: 'ogg_opus', Text: 'तीस कंबल' });
    expect(speechInput('x'.repeat(5000)).Text!.length).toBeLessThanOrEqual(1500);
  });

  it('runs the transcribe flow against fake clients and cleans up', async () => {
    const cmds: string[] = [];
    let polls = 0;
    const s3 = { send: async (c: { constructor: { name: string } }) => {
      cmds.push(c.constructor.name);
      if (c.constructor.name === 'GetObjectCommand') return { Body: { transformToString: async () => JSON.stringify({ results: { transcripts: [{ transcript: 'तीस कंबल' }] } }) } };
      return {};
    } };
    const tr = { send: async (c: { constructor: { name: string } }) => {
      cmds.push(c.constructor.name);
      if (c.constructor.name === 'GetTranscriptionJobCommand') {
        polls++;
        return { TranscriptionJob: { TranscriptionJobStatus: polls < 3 ? 'IN_PROGRESS' : 'COMPLETED' } };
      }
      return {};
    } };
    const text = await transcribe(new Uint8Array([1]), { id: 'u1', bucket: 'b', s3: s3 as never, transcribe: tr as never, sleep: async () => {} });
    expect(text).toBe('तीस कंबल');
    expect(polls).toBe(3);
    expect(cmds).toContain('PutObjectCommand');
    expect(cmds).toContain('StartTranscriptionJobCommand');
    expect(cmds.filter((c) => c === 'DeleteObjectCommand')).toHaveLength(2);
  });

  it('gives up with an empty transcript when the job fails', async () => {
    const tr = { send: async (c: { constructor: { name: string } }) => c.constructor.name === 'GetTranscriptionJobCommand' ? { TranscriptionJob: { TranscriptionJobStatus: 'FAILED' } } : {} };
    const s3 = { send: async () => ({}) };
    expect(await transcribe(new Uint8Array([1]), { id: 'u2', bucket: 'b', s3: s3 as never, transcribe: tr as never, sleep: async () => {} })).toBe('');
  });

  it('speak returns the audio bytes and falls back to Aditi', async () => {
    const seen: string[] = [];
    const polly = { send: async (c: { input: { VoiceId: string } }) => {
      seen.push(c.input.VoiceId);
      if (c.input.VoiceId === 'Kajal') throw new Error('not in region');
      return { AudioStream: { transformToByteArray: async () => new Uint8Array([7, 7]) } };
    } };
    expect(await speak('तीस कंबल', { polly: polly as never })).toEqual(new Uint8Array([7, 7]));
    expect(seen).toEqual(['Kajal', 'Aditi']);
  });
});

describe('i18n', () => {
  it('has the helpline line', () => {
    expect(HELPLINE_HI).toBe('ज़रूरत हो तो 14461 पर फ़ोन करें।');
    expect(savedText('hi')).toContain(HELPLINE_HI);
    expect(savedText('en')).toContain('14461');
  });
  it('renders a confirm card in Hindi and English', () => {
    const need = { counts: { blanket: 30, socks: 10 }, flags: { womenChildren: true, elderly: false, wetNight: true }, peopleTonight: 60 };
    const hi = confirmCard(need, 'hi');
    expect(hi).toContain('कंबल: 30');
    expect(hi).toContain('मोज़े');
    expect(hi).toContain('60');
    const en = confirmCard(need, 'en');
    expect(en).toContain('Blankets: 30');
  });
  it('has the same keys in Hindi and English', () => {
    expect(Object.keys(t.hi).sort()).toEqual(Object.keys(t.en).sort());
  });
});
