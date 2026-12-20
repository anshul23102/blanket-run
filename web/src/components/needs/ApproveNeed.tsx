import { useState } from 'react';
import { api, isDemo } from '../../api';
import { useI18n } from '../../i18n';
import { Banner, Button, Sheet } from '../ds';
import { nt } from './text';

export type ApproveResult = Awaited<ReturnType<typeof api.approveNeed>>;
/** The message key for each way an approve can end. */
export const APPROVE_MSG: Record<ApproveResult, string> = {
  ok: 'n.ap_done', forbidden: 'n.ap_err_forbidden', offline: 'n.ap_err_offline', error: 'n.ap_err',
};

/**
 * Coordinator "Approve" for a request held for review (counts over the shelter's capacity). A confirm sheet comes
 * first; the call is POST /needs/{id}/approve (coordinator role only). In demo mode it only changes the demo data and says so.
 */
export function ApproveNeed({ needId, onChanged }: { needId: string; onChanged?: () => void }) {
  const { lang } = useI18n();
  const demo = isDemo();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ key: string; ok: boolean } | null>(null);
  const L = (k: string) => nt(lang, k);

  async function go() {
    setBusy(true);
    const r = await api.approveNeed(needId);
    setBusy(false);
    setOpen(false);
    setMsg({ key: r === 'ok' && demo ? 'n.ap_done_demo' : APPROVE_MSG[r], ok: r === 'ok' });
    if (r === 'ok') onChanged?.();
  }

  return (
    <section className="nd-approve" aria-labelledby="nd-ap-h">
      <h3 id="nd-ap-h" lang={lang}>{L('n.ap_h')}</h3>
      <p lang={lang}>{L('n.ap_why')}</p>
      <Button variant="primary" icon="check_circle" onClick={() => { setMsg(null); setOpen(true); }}><span lang={lang}>{L('n.ap_btn')}</span></Button>
      {msg && <p className="nd-ap-msg" role={msg.ok ? 'status' : 'alert'} lang={lang}>{L(msg.key)}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="nd-ap-q">
        <div className="rf-sheet">
          <h2 id="nd-ap-q" className="rf-sheet-h" lang={lang}>{L('n.ap_q')}</h2>
          <p className="rf-sheet-p" lang={lang}>{L('n.ap_body')}</p>
          {demo && <Banner tone="info" word={false}><span lang={lang}>{L('n.ap_body_demo')}</span></Banner>}
          <Button variant="primary" size="lg" block loading={busy} onClick={() => void go()}><span lang={lang}>{L('n.ap_confirm')}</span></Button>
          <Button variant="secondary" size="lg" block onClick={() => setOpen(false)}><span lang={lang}>{L('n.ap_cancel')}</span></Button>
        </div>
      </Sheet>
    </section>
  );
}
