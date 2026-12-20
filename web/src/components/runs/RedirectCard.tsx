import { useEffect, useRef } from 'react';
import { spot } from '../../data';
import { Bi, itemQty, useI18n } from '../../i18n';
import { ItemIcon } from '../../icons';
import type { RedirectEvent } from '../../types';
import { Button, Num } from '../ds';
import type { Mine } from './mine';
import '../../runs.css';

/** "The plan changed": a full-screen alert because the volunteer may be on the road. One primary button. */
export function RedirectCard({ ev, old, onAccept, onClose }: { ev: RedirectEvent; old: Mine; onAccept: () => void; onClose: () => void }) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const next = ev.newRun ? spot(ev.newRun.shelterId) : null;
  const name = next ? (lang === 'hi' && next.nameHi ? next.nameHi : next.name) : '';
  return (
    <div className="rn-redirect" role="alertdialog" aria-modal="true" aria-labelledby="redirect-title" tabIndex={-1} ref={ref}>
      <div className="rn-redirect-in">
        <p className="rn-redirect-kicker"><Bi k="run.plan_changed" /></p>
        <p className="rn-redirect-from"><s lang="en">{spot(old.spotId).name}</s></p>
        {next && ev.newRun ? (
          <>
            <h2 id="redirect-title" className="rn-redirect-title"><span lang={lang}>{t('run.go_instead', { place: name })}</span></h2>
            <div className="rn-redirect-what">
              <ItemIcon item={ev.newRun.item} size={56} />
              <Num className="rn-hero-n">{Math.min(ev.newRun.qty, old.qty)}</Num>
              <span lang={lang}>{ev.newRun.distanceKm} {t('run.km')}</span>
            </div>
            {next.kind === 'cluster' && next.approxPeople && <p lang={lang}>{t('run.load', { n: next.approxPeople, item: itemQty(ev.newRun.item, Math.ceil((next.approxPeople * 11) / 10), lang) })}</p>}
            <p className="rn-redirect-why"><Bi k="run.redirect_why" /></p>
            <Button variant="primary" size="lg" block onClick={onAccept}><Bi k="run.go_instead_btn" /></Button>
          </>
        ) : (
          <>
            <h2 id="redirect-title" className="rn-redirect-title"><Bi k="run.no_new_run" /></h2>
            <Button variant="primary" size="lg" block onClick={onClose}><Bi k="gen.close" /></Button>
          </>
        )}
      </div>
    </div>
  );
}
