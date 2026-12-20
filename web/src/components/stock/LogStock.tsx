import { useState } from 'react';
import { api } from '../../api';
import { pointName } from '../../data';
import { useI18n } from '../../i18n';
import { ItemIcon } from '../../icons';
import { itemName, moreItemsByGroup, POPULAR_ITEMS, groupName } from '../../items';
import type { Counts, ItemType } from '../../types';
import { Toast, useToast } from '../../ui';
import { Button, Ledger, LedgerRow, Num, SectionHeader, Sheet } from '../ds';
import { ShelterStepper } from '../ShelterStepper';
import { nonZero, totalOf } from './stockLogic';
import { sk, St } from './text';
import '../../stock.css';

/** The Log stock form: steppers (popular items, then the rest), a sticky Review button, and a confirm sheet before anything is sent. */
export function LogStock({ pointId, initial, onSaved }: { pointId: string; initial: Counts; onSaved: () => void }) {
  const { lang } = useI18n();
  const [counts, setCounts] = useState<Counts>({ ...initial });
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, showToast, closeToast] = useToast();
  const total = totalOf(counts);
  const lines = nonZero(counts);
  const stepper = (item: ItemType) => {
    const name = itemName(item, lang);
    const n = counts[item] ?? 0;
    return (
      <ShelterStepper
        key={item}
        className="sk-stepper"
        labelKey={`item.${item}`}
        icon={<ItemIcon item={item} size={36} />}
        value={n}
        chips={[10, 50]}
        max={5000}
        onChange={(v) => setCounts((c) => ({ ...c, [item]: v }))}
        decLabel={sk(lang, 'sk.dec', { item: name })}
        incLabel={sk(lang, 'sk.inc', { item: name })}
        valueLabel={sk(lang, 'sk.val', { item: name, n })}
      />
    );
  };

  async function save() {
    setSaving(true);
    const res = await api.putStock(pointId, counts);
    setSaving(false);
    setConfirm(false);
    showToast({ k: res.status === 'queued' ? 'need.sent_offline' : res.status === 'sent' ? 'net.synced' : 'err.generic', tone: res.status === 'rejected' ? 'stop' : 'ok' });
    if (res.status !== 'rejected') onSaved();
  }

  return (
    <section className="sk-sec sk-log" aria-labelledby="sk-log-h">
      <SectionHeader id="sk-log-h" title={<St k="sk.log_h" />} />
      <p className="fine"><St k="sk.log_hint" /></p>
      <div className="sk-steps">{POPULAR_ITEMS.map(stepper)}</div>
      <details className="sk-more">
        <summary><St k="sk.log_more" /></summary>
        {moreItemsByGroup().map((g) => (
          <div key={g.group} className="sk-group">
            <h3 className="sk-group-h" lang={lang}>{groupName(g.group, lang)}</h3>
            <div className="sk-steps">{g.items.map(stepper)}</div>
          </div>
        ))}
      </details>

      <div className="sk-bar" role="group">
        <Button variant="primary" size="lg" block onClick={() => setConfirm(true)}>
          <St k="sk.log_review" /><Num>{total}</Num>
        </Button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} labelledBy="sk-confirm-h">
        <div className="rf-sheet">
          <h2 id="sk-confirm-h" className="rf-sheet-h"><St k="sk.confirm_h" /></h2>
          <p className="rf-sheet-p"><St k="sk.confirm_body" v={{ point: pointName(pointId) }} /></p>
          {lines.length === 0 ? (
            <p className="rf-sheet-note"><St k="sk.confirm_zero" /></p>
          ) : (
            <Ledger aria-label={sk(lang, 'sk.log_h')}>
              {lines.map(([k, n]) => <LedgerRow key={k} density="dense" title={<span lang={lang}>{itemName(k, lang)}</span>} action={<Num>{n}</Num>} />)}
              <LedgerRow density="dense" title={<St k="sk.col_total" />} action={<Num>{total}</Num>} />
            </Ledger>
          )}
          <Button variant="primary" size="lg" block loading={saving} onClick={() => void save()}><St k="sk.confirm_save" /></Button>
          <Button variant="secondary" size="lg" block onClick={() => setConfirm(false)}><St k="sk.confirm_back" /></Button>
        </div>
      </Sheet>
      <Toast msg={toast} onClose={closeToast} />
    </section>
  );
}
