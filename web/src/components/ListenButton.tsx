import { useEffect, useRef, useState } from 'react';
import hiStrings from '../i18n/listen.hi.json';
import enStrings from '../i18n/listen.en.json';
import { browserEngine, speakHindi, stopSpeaking, watchHindiVoice } from '../lib/speak';
import '../listen.css';

type Strings = typeof hiStrings;
const S: Record<'hi' | 'en', Strings> = { hi: hiStrings, en: enStrings };

/**
 * "सुनो" button: reads `text` aloud with a Hindi voice (speechSynthesis, no network).
 * Renders nothing when the device has no Hindi voice, so it never reads Hindi in an English voice.
 * Stops on unmount, on route change (hashchange) and when `text` changes.
 */
export function ListenButton({ text, lang = 'hi', className }: { text: string; lang?: 'hi' | 'en'; className?: string }) {
  const [hasVoice, setHasVoice] = useState(false);
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const s = S[lang] ?? S.hi;

  useEffect(() => {
    alive.current = true;
    const off = watchHindiVoice((v) => { if (alive.current) setHasVoice(v !== null); });
    return () => { alive.current = false; off(); };
  }, []);

  useEffect(() => {
    const stop = () => { stopSpeaking(); if (alive.current) setPlaying(false); };
    window.addEventListener('hashchange', stop);
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('hashchange', stop);
      window.removeEventListener('pagehide', stop);
      if (playing) stopSpeaking(); // we started it; do not leave it talking
    };
  }, [playing]);

  useEffect(() => { // new text: stop reading the old one
    return () => { if (browserEngine()) { stopSpeaking(); } };
  }, [text]);

  if (!hasVoice || !text.trim()) return null;

  const toggle = () => {
    if (playing) { stopSpeaking(); setPlaying(false); return; }
    const ok = speakHindi(text, () => { if (alive.current) setPlaying(false); });
    setPlaying(ok);
  };

  return (
    <button
      type="button"
      className={`listen-btn${className ? ` ${className}` : ''}`}
      onClick={toggle}
      aria-pressed={playing}
      aria-label={playing ? s['listen.stop_label'] : s['listen.play_label']}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {playing ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />}
      </svg>
      <span>{playing ? s['listen.stop'] : s['listen.play']}</span>
    </button>
  );
}
