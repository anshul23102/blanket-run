/**
 * Spoken Hindi for the "सुनो" button. Browser speechSynthesis only: no network, no cloud TTS.
 * Rule: speak Hindi only with a Hindi voice. If none exists, say so (return null) so the UI hides the button.
 * Numbers stay digits: a Hindi voice reads digits correctly, while hand-made number words (Hindi
 * 1 to 99 are all irregular) would risk saying the wrong number to someone who acts on it.
 */
import { ITEM_META, isItemType } from '../items';
import type { ItemType } from '../types';

export interface VoiceLike { lang: string; name?: string; localService?: boolean; voiceURI?: string }
export interface SpeechEngine {
  getVoices(): VoiceLike[];
  speak(u: unknown): void;
  cancel(): void;
  addEventListener?(type: 'voiceschanged', fn: () => void): void;
  removeEventListener?(type: 'voiceschanged', fn: () => void): void;
}

/** "hi-IN", "hi_IN" (older Android), "hi" and "HI-in" all count; "hin" or "hr-HR" do not. */
export function isHindiLang(lang: string | undefined | null): boolean {
  if (!lang) return false;
  return /^hi([-_]|$)/i.test(lang.trim());
}

/** Best Hindi voice: hi-IN first, then on-device ones (they work offline). null if there is none. */
export function pickHindiVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const hi = voices.filter((v) => isHindiLang(v.lang));
  if (hi.length === 0) return null;
  const score = (v: V) => (/^hi[-_]in$/i.test(v.lang.trim()) ? 2 : 0) + (v.localService ? 1 : 0);
  return [...hi].sort((a, b) => score(b) - score(a))[0] ?? null;
}

export const SPEAK_RATE = 0.85;

// ---- sentence builders (pure) ------------------------------------------------------------------

export type ItemCounts = Partial<Record<string, number>>;

const clean = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** "कंबल 20, मोज़े 10". Unknown ids and zero counts are skipped (never read out a made-up name). */
export function itemsPhrase(counts: ItemCounts): string {
  const parts: string[] = [];
  for (const [id, raw] of Object.entries(counts)) {
    const n = clean(raw);
    if (n > 0 && isItemType(id)) parts.push(`${ITEM_META[id as ItemType].hi} ${n}`);
  }
  return parts.join(', ');
}

/** What a shelter needs: "रैन बसेरा X को चाहिए: कंबल 20, मोज़े 10।" Empty string if nothing is asked. */
export function needSentence(counts: ItemCounts, shelterName?: string): string {
  const items = itemsPhrase(counts);
  if (!items) return '';
  const who = shelterName?.trim() ? `${shelterName.trim()} को` : 'रैन बसेरे को';
  return `${who} चाहिए: ${items}।`;
}

/** A volunteer run: "चलना है: कंबल 20, दरी 5। पहुँचाना है: रैन बसेरा X।" */
export function runSentence(counts: ItemCounts, shelterName?: string): string {
  const items = itemsPhrase(counts);
  if (!items) return '';
  const to = shelterName?.trim() ? ` पहुँचाना है: ${shelterName.trim()}।` : '';
  return `ले जाना है: ${items}।${to}`;
}

/** A redirect or cold alert: the already-written message, prefixed once so the listener knows it is an alert. */
export function alertSentence(message: string): string {
  const m = message.trim();
  return m ? `सूचना। ${m}` : '';
}

// ---- engine wiring ----------------------------------------------------------------------------

export function browserEngine(): SpeechEngine | null {
  if (typeof window === 'undefined') return null;
  const s = (window as unknown as { speechSynthesis?: SpeechEngine }).speechSynthesis;
  return s && typeof s.getVoices === 'function' ? s : null;
}

/** Watches voices (they often load late). Calls cb with the Hindi voice or null; returns an unsubscribe. */
export function watchHindiVoice(cb: (v: VoiceLike | null) => void, engine: SpeechEngine | null = browserEngine()): () => void {
  if (!engine) { cb(null); return () => {}; }
  const check = () => cb(pickHindiVoice(engine.getVoices()));
  check();
  engine.addEventListener?.('voiceschanged', check);
  return () => engine.removeEventListener?.('voiceschanged', check);
}

export interface Utterance { text: string; lang: string; rate: number; voice?: unknown; onend?: () => void; onerror?: () => void }

/**
 * Speak one utterance, cancelling whatever was playing (one at a time). Returns false (and speaks nothing)
 * when text is empty or no Hindi voice exists. makeUtterance is injectable for tests.
 */
export function speakHindi(
  text: string,
  onDone: () => void = () => {},
  engine: SpeechEngine | null = browserEngine(),
  make: (text: string) => Utterance = (t) => new SpeechSynthesisUtterance(t) as unknown as Utterance,
): boolean {
  const t = text.trim();
  if (!engine || !t) return false;
  const voice = pickHindiVoice(engine.getVoices());
  if (!voice) return false;
  engine.cancel();
  const u = make(t);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = SPEAK_RATE;
  u.onend = onDone;
  u.onerror = onDone;
  engine.speak(u);
  return true;
}

export function stopSpeaking(engine: SpeechEngine | null = browserEngine()): void {
  engine?.cancel();
}
