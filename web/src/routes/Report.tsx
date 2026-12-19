import '../components/wave2.css';
import '../a11y-extra.css';
import { api, isDemo } from '../api';
import { DataQualityStrip, GapTable, NightStrip, OutcomeTiles, StockCells } from '../components/BoardPanels';
import { pointName } from '../data';
import { Bi, formatDate, formatTime, translate, useI18n } from '../i18n';
import { Printer } from '../icons';
import { unitsOf, unmetUnits, type NightSample } from '../lib/board';
import { useLive } from '../live';
import type { BoardView } from '../types';
import { NetStrip, NightBanner, TopBar, useNow, useTheme } from '../ui';

function loadSample(): NightSample | null {
  try {
    return JSON.parse(localStorage.getItem('br-board-sample') ?? 'null') as NightSample | null;
  } catch {
    return null;
  }
}

/**
 * #/report: tonight on one printable A4 page (browser "Save as PDF"). Counts only: no names, no pins of
 * clusters, no photos. For a coordinator; the data comes from the same /board call as the board.
 */
export default function Report() {
  const { t, lang } = useI18n();
  const [theme, toggleTheme] = useTheme('report', 'day');
  const { data, updatedAt } = useLive<BoardView>('/board', api.board);
  const now = useNow(60_000);
  const demo = isDemo();

  return (
    <div className="screen report-screen">
      <TopBar titleKey="report.title" theme={theme} onTheme={toggleTheme} onBack={() => (location.hash = '#/board')} />
      <NetStrip />
      <div className="report">
        <header className="report-head">
          <div>
            <h2 className="report-title"><Bi k="report.title" /></h2>
            <p className="muted" lang={lang}>
              {formatDate(lang, now)} · {t('report.made', { time: formatTime(lang, updatedAt ?? now) })}
              {demo && <> · <b>{t('report.demo')}</b></>}
            </p>
          </div>
          <div className="report-actions no-print">
            <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={22} /><Bi k="report.print" inline /></button>
            <a className="btn btn-ghost" href="#/board"><Bi k="report.back" inline /></a>
          </div>
        </header>

        {!data || !updatedAt ? (
          <p className="muted"><Bi k="report.no_data" /></p>
        ) : (
          <>
            <NightBanner night={data.night} compact />

            <section aria-labelledby="r-counts">
              <h2 id="r-counts"><Bi k="report.tonight" inline /></h2>
              <ul className="report-nums">
                <li><span className="muted"><Bi k="report.open_requests" inline /></span><b>{data.needs.filter((n) => n.status === 'open').length}</b></li>
                <li><span className="muted"><Bi k="report.units_short" inline /></span><b>{unmetUnits(data.needs)}</b></li>
                <li><span className="muted"><Bi k="report.on_the_way" inline /></span><b>{data.activeClaims.length}</b></li>
                <li><span className="muted"><Bi k="report.stock_units" inline /></span><b>{data.stock.reduce((s, x) => s + unitsOf(x.available), 0)}</b></li>
              </ul>
            </section>

            <section aria-labelledby="r-out">
              <h2 id="r-out"><Bi k="report.outcomes" inline /></h2>
              <OutcomeTiles data={data} asOf={updatedAt} now={now} />
            </section>

            <NightStrip data={data} sample={loadSample()} />
            <GapTable data={data} />

            <section aria-labelledby="r-stock">
              <h2 id="r-stock"><Bi k="report.stock_by_point" inline /></h2>
              <ul className="report-stock">
                {data.stock.map((s) => (
                  <li key={s.pointId}><span lang="en">{pointName(s.pointId)}</span><StockCells available={s.available} /></li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="r-notes">
              <h2 id="r-notes"><Bi k="report.notes" inline /></h2>
              <DataQualityStrip data={data} demo={demo} />
            </section>
          </>
        )}

        <footer className="report-foot">
          <span lang="en">{translate('en', 'report.counts_only')}</span>
          <span lang="hi">{translate('hi', 'report.counts_only')}</span>
        </footer>
      </div>
    </div>
  );
}
