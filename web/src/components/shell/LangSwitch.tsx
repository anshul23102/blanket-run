import { useI18n } from '../../i18n';
import { setShowBoth } from '../../lib/langPolicy';
import { useShowBoth } from './ctx';
import { st } from './text';

/** Three always-visible choices: Hindi, English, and both together. Each name is in its own script. */
export function LangSwitch() {
  const { lang, setLang } = useI18n();
  const both = useShowBoth();
  const pick = (l: 'hi' | 'en') => { setShowBoth(false); setLang(l); };
  return (
    <div className="sh-lang" role="group" aria-label={`${st('hi', 'lang.group')} / ${st('en', 'lang.group')}`}>
      <button type="button" lang="hi" aria-pressed={!both && lang === 'hi'} onClick={() => pick('hi')}>{st('hi', 'lang.hi')}</button>
      <button type="button" lang="en" aria-pressed={!both && lang === 'en'} onClick={() => pick('en')}>{st('en', 'lang.en')}</button>
      <button type="button" lang={lang} aria-pressed={both} aria-label={st(lang, 'lang.both_label')} title={st(lang, 'lang.both')} onClick={() => setShowBoth(!both)}>
        {st(lang, 'lang.both_short')}
      </button>
    </div>
  );
}
