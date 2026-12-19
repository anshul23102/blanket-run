import { describe, expect, it, vi } from 'vitest';
import { ITEM_META } from '../src/items';
import { alertSentence, isHindiLang, itemsPhrase, needSentence, pickHindiVoice, runSentence, speakHindi, SPEAK_RATE, watchHindiVoice, type SpeechEngine, type Utterance } from '../src/lib/speak';
import hi from '../src/i18n/listen.hi.json';
import en from '../src/i18n/listen.en.json';

describe('voice picking', () => {
  it('matches hi, hi-IN, hi_IN only', () => {
    for (const l of ['hi', 'hi-IN', 'hi_IN', 'HI-in']) expect(isHindiLang(l)).toBe(true);
    for (const l of ['en-IN', 'hr-HR', 'hin', '', undefined, null]) expect(isHindiLang(l)).toBe(false);
  });
  it('never falls back to an English voice', () => {
    expect(pickHindiVoice([{ lang: 'en-IN' }, { lang: 'en-US' }])).toBeNull();
    expect(pickHindiVoice([])).toBeNull();
  });
  it('prefers hi-IN and on-device voices', () => {
    const v = pickHindiVoice([{ lang: 'hi', name: 'a' }, { lang: 'hi-IN', name: 'b' }, { lang: 'hi-IN', name: 'c', localService: true }]);
    expect(v?.name).toBe('c');
  });
});

describe('sentences', () => {
  it('uses catalogue Hindi names with digits', () => {
    expect(itemsPhrase({ blanket: 20, socks: 10 })).toBe(`${ITEM_META.blanket.hi} 20, ${ITEM_META.socks.hi} 10`);
  });
  it('skips unknown items, zero and bad counts', () => {
    expect(itemsPhrase({ sofa: 3, blanket: 0, cap: -1, socks: NaN, gloves: 2.9 })).toBe(`${ITEM_META.gloves.hi} 2`);
    expect(needSentence({})).toBe('');
    expect(runSentence({ sofa: 1 })).toBe('');
  });
  it('need and run sentences carry the shelter name', () => {
    expect(needSentence({ blanket: 5 }, ' रैन बसेरा क ')).toBe('रैन बसेरा क को चाहिए: कंबल 5।');
    expect(needSentence({ blanket: 5 })).toContain('रैन बसेरे को');
    expect(runSentence({ ground_sheet: 5 }, 'ख')).toBe('ले जाना है: दरी 5। पहुँचाना है: ख।');
    expect(runSentence({ ground_sheet: 5 })).toBe('ले जाना है: दरी 5।');
  });
  it('alert sentence', () => {
    expect(alertSentence('  ')).toBe('');
    expect(alertSentence('x')).toBe('सूचना। x');
  });
  it('button strings exist in both languages', () => {
    expect(Object.keys(hi)).toEqual(Object.keys(en));
    expect(hi['listen.play']).toBe('सुनो');
  });
});

function fakeEngine(voices: { lang: string }[]) {
  const listeners: (() => void)[] = [];
  const spoken: Utterance[] = [];
  const e = {
    voices, spoken, cancel: vi.fn(),
    getVoices() { return this.voices; },
    speak(u: unknown) { spoken.push(u as Utterance); },
    addEventListener(_t: 'voiceschanged', fn: () => void) { listeners.push(fn); },
    removeEventListener(_t: 'voiceschanged', fn: () => void) { listeners.splice(listeners.indexOf(fn), 1); },
    fire() { listeners.forEach((f) => f()); }, listeners,
  };
  return e as typeof e & SpeechEngine;
}
const mk = (text: string): Utterance => ({ text, lang: '', rate: 1 });

describe('speaking', () => {
  it('speaks slowly with the Hindi voice, cancelling first', () => {
    const e = fakeEngine([{ lang: 'en-US' }, { lang: 'hi-IN' }]);
    const done = vi.fn();
    expect(speakHindi(' नमस्ते ', done, e, mk)).toBe(true);
    expect(e.cancel).toHaveBeenCalledTimes(1);
    expect(e.spoken).toHaveLength(1);
    expect(e.spoken[0]).toMatchObject({ text: 'नमस्ते', lang: 'hi-IN', rate: SPEAK_RATE });
    e.spoken[0]!.onend!();
    expect(done).toHaveBeenCalled();
  });
  it('refuses without a Hindi voice or text', () => {
    const e = fakeEngine([{ lang: 'en-US' }]);
    expect(speakHindi('नमस्ते', () => {}, e, mk)).toBe(false);
    expect(speakHindi('  ', () => {}, fakeEngine([{ lang: 'hi-IN' }]), mk)).toBe(false);
    expect(e.spoken).toHaveLength(0);
    expect(speakHindi('x', () => {}, null, mk)).toBe(false);
  });
  it('picks up voices that load late, and unsubscribes', () => {
    const e = fakeEngine([]);
    const seen: (unknown | null)[] = [];
    const off = watchHindiVoice((v) => seen.push(v), e);
    expect(seen).toEqual([null]);
    e.voices = [{ lang: 'hi-IN' }];
    e.fire();
    expect(seen[1]).toMatchObject({ lang: 'hi-IN' });
    off();
    expect(e.listeners).toHaveLength(0);
  });
  it('no engine: reports no voice', () => {
    const seen: unknown[] = [];
    watchHindiVoice((v) => seen.push(v), null);
    expect(seen).toEqual([null]);
  });
});
