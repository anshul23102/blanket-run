import '../runs.css';
import { useState } from 'react';
import { api } from '../api';
import { Bi, formatTime, useI18n } from '../i18n';
import { Alert, Check, Flag, Hospital, Market, Cluster as StreetIcon, Station } from '../icons';
import { clusterKind, coordinatorSightings, volunteerSighting } from '../lib/clusters';
import type { ClusterKind, Sighting, SightingKind } from '../types';
import { Button } from './ds';

const KIND_ICON = { street: StreetIcon, hospital: Hospital, station: Station, market: Market } as const;

/** The kind of place: icon and word, so it never rests on colour. Hospital also carries a one-line priority hint. */
export function KindTag({ kind }: { kind?: ClusterKind }) {
  const k = clusterKind({ kind });
  const Icon = KIND_ICON[k];
  return (
    <span className={`rn-kind rn-kind-${k}`}>
      <Icon size={18} />
      <Bi k={`cluster.${k}`} inline />
    </span>
  );
}

export function HospitalHint() {
  return (
    <p className="rn-hint" role="note">
      <Hospital size={22} />
      <Bi k="cluster.hospital_hint" />
    </p>
  );
}

/** Volunteers: only "reported moved/cleared at HH:MM". Never the details, never who. */
export function SightingLine({ sightings, clusterId }: { sightings?: Sighting[]; clusterId: string }) {
  const { t, lang } = useI18n();
  const s = volunteerSighting(sightings, clusterId);
  if (!s) return null;
  return (
    <p className="rn-sightline" lang={lang}>
      <Flag size={18} />
      <span>{t(s.kind === 'cleared' ? 'sighting.vol_cleared' : 'sighting.vol_moved', { time: formatTime(lang, s.at) })}</span>
      <span className="muted"> · {t('sighting.check_first')}</span>
    </p>
  );
}

/** Coordinators: every report in the last 24 h with its real kind and time. */
export function CoordinatorSightings({ sightings, clusterId }: { sightings?: Sighting[]; clusterId: string }) {
  const { t, lang } = useI18n();
  const list = coordinatorSightings(sightings, clusterId);
  if (list.length === 0) return null;
  return (
    <ul className="rn-sightlist" aria-label={t('sighting.coord_title')}>
      {list.map((s) => (
        <li key={s.at + s.kind} className={s.kind === 'eviction' ? 'rn-sight-evict' : ''}>
          {s.kind === 'eviction' ? <Alert size={16} /> : <Flag size={16} />}
          <span lang={lang}>{t(`sighting.coord_${s.kind}`)} · {formatTime(lang, s.at)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Three big buttons: eviction seen here / people moved / spot is empty. Saved on the phone first. */
export function SightingButtons({ clusterId }: { clusterId: string }) {
  const [sent, setSent] = useState<SightingKind | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(kind: SightingKind) {
    setBusy(true);
    await api.sighting(clusterId, kind);
    setBusy(false);
    setSent(kind);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate([30]);
  }
  return (
    <details className="rn-sight">
      <summary><Flag size={20} /><Bi k="sighting.title" inline /></summary>
      <div className="rn-sight-btns">
        {(['eviction', 'moved', 'cleared'] as const).map((k) => (
          <Button key={k} variant="secondary" block disabled={busy} className={k === 'eviction' ? 'btn-stop-ghost' : undefined} onClick={() => void send(k)}>
            {sent === k ? <Check size={22} /> : k === 'eviction' ? <Alert size={22} /> : <Flag size={22} />}
            <Bi k={`sighting.${k}`} />
          </Button>
        ))}
      </div>
      {sent && <p className="rn-sight-sent" role="status"><Bi k="sighting.sent" /></p>}
    </details>
  );
}
