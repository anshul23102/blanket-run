import { useEffect } from 'react';
import type { RouteProps } from '../App';
import { useI18n } from '../i18n';
import { Button, LedgerRow, Ledger } from '../components/ds';
import { NightReport } from '../components/reports/NightReport';
import { PRINT_DOCS, PrintKit, type PrintDoc } from '../components/reports/PrintKit';
import { Rx } from '../components/reports/Rx';
import { usePageStyle } from '../components/reports/Fit';
import { ReplayPlayer } from './Replay';
import '../print.css';
import '../slip.css';
import '../reports.css';

type Section = 'night' | 'print' | 'replay';

/** `rest` is the path after #/reports: [] or ['night', date] or ['print', doc?] or ['replay']. */
export function sectionOf(rest: string[]): { section: Section; date?: string; doc: PrintDoc } {
  const [a, b] = rest;
  if (a === 'print') return { section: 'print', doc: (PRINT_DOCS as string[]).includes(b ?? '') ? (b as PrintDoc) : 'token' };
  if (a === 'replay') return { section: 'replay', doc: 'token' };
  return { section: 'night', date: a === 'night' && b && /^\d{4}-\d{2}-\d{2}$/.test(b) ? b : undefined, doc: 'token' };
}

const SECTION_HREF: Record<Section, string> = { night: '#/reports', print: '#/reports/print', replay: '#/reports/replay' };

/**
 * #/reports: everything that ends up on paper or in a leader's hands, as sections of one page: the night report (A4,
 * counts only), the print kit (token card, how-to-ask poster, delivery slip) and the recorded-night replay.
 * The old #/token, #/slip and #/replay addresses still work as deep links.
 */
export default function Reports({ rest }: RouteProps) {
  const { lang } = useI18n();
  const { section, date, doc } = sectionOf(rest);
  usePageStyle(section === 'night' ? 'size: A4; margin: 8mm' : '');

  useEffect(() => {
    if (section === 'night') document.documentElement.dataset.print = 'rep';
    return () => void delete document.documentElement.dataset.print;
  }, [section]);

  const tabs: { id: Section; k: string }[] = [
    { id: 'night', k: 'rp.tab_night' },
    { id: 'print', k: 'rp.tab_print' },
    { id: 'replay', k: 'rp.tab_replay' },
  ];

  return (
    <div className="sh-page rp-page">
      <h1 lang={lang}><Rx k="rp.title" inline /></h1>
      <p className="rp-lede"><Rx k="rp.lede" /></p>

      <nav className="tabs rp-tabs" aria-label={lang === 'hi' ? 'रिपोर्ट के भाग' : 'Report sections'}>
        {tabs.map((tb) => (
          <a key={tb.id} className="tab" href={SECTION_HREF[tb.id]} aria-current={section === tb.id ? 'page' : undefined}><Rx k={tb.k} inline /></a>
        ))}
      </nav>

      {section === 'night' && (
        <section className="rp-section" aria-label={lang === 'hi' ? 'रात की रिपोर्ट' : 'Night report'}>
          <div className="rp-bar no-print">
            <p className="rp-why"><Rx k="rp.why_night" /></p>
            <Button variant="primary" size="lg" icon="printer" onClick={() => window.print()}><Rx k="rp.print" inline /></Button>
            <p className="rp-fine"><Rx k="rp.print_tip" inline /></p>
          </div>
          <p className="rp-fine rp-note-screen no-print"><Rx k="rp.preview" inline /> · <Rx k="rp.preview_note" inline /></p>
          <NightReport date={date} />
        </section>
      )}

      {section === 'print' && (
        <section className="rp-section" aria-label={lang === 'hi' ? 'छापने के काग़ज़' : 'Paper to print'}>
          <h2 className="rp-subhead no-print"><Rx k="rp.docs" inline /></h2>
          <Ledger className="rp-docs no-print" aria-label={lang === 'hi' ? 'छापने के काग़ज़' : 'Paper to print'}>
            {PRINT_DOCS.map((d) => (
              <LedgerRow
                key={d}
                titleAs="h3"
                title={<Rx k={`rp.doc_${d}`} inline />}
                why={<Rx k={`rp.why_${d}`} inline />}
                href={`#/reports/print/${d}`}
                current={doc === d}
                density="dense"
              />
            ))}
          </Ledger>
          <PrintKit doc={doc} />
        </section>
      )}

      {section === 'replay' && (
        <section className="rp-section" aria-label={lang === 'hi' ? 'रिकॉर्ड की हुई रात' : 'Recorded night'}>
          <ReplayPlayer />
        </section>
      )}
    </div>
  );
}
