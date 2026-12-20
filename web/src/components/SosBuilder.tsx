import { useMemo, useState } from 'react';
import { Bi, useI18n } from '../i18n';
import { Check, People } from '../icons';
import { copyText, tgShareUrl, waShareUrl } from '../lib/share';
import { buildSos, mapsLink, SOS_CONDITIONS, type SosCondition } from '../lib/sos';
import { Stepper } from '../ui';
import './helpStyles';

/** Builds the text a volunteer reads out on 112 or pastes into a group. Nothing is sent by us. */
export function SosBuilder({ landmark }: { landmark: string }) {
  const { t } = useI18n();
  const [people, setPeople] = useState(0);
  const [condition, setCondition] = useState<SosCondition | undefined>();
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [geoFailed, setGeoFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = useMemo(
    () => buildSos({ landmark, lat: pos?.lat, lng: pos?.lng, people: people || undefined, condition }, 'both'),
    [landmark, pos, people, condition],
  );
  function locate() {
    setGeoFailed(false);
    if (!navigator.geolocation) return setGeoFailed(true);
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setGeoFailed(true),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  }
  async function copy() {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }
  return (
    <div className="sos">
      <button type="button" className="btn btn-secondary btn-block" onClick={locate}>
        <Bi k="sos.use_location" />
        {pos && <Check size={22} />}
      </button>
      {geoFailed && <p className="note"><Bi k="sos.location_off" /></p>}
      {pos && <p className="muted"><a href={mapsLink(pos.lat, pos.lng)} target="_blank" rel="noreferrer">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)} ↗</a></p>}
      <Stepper labelKey="sos.people_label" icon={<People size={36} />} value={people} onChange={setPeople} chips={[5]} max={999} />
      <fieldset className="sos-cond">
        <legend><Bi k="sos.condition_label" /></legend>
        <div className="chips">
          {SOS_CONDITIONS.map((c) => (
            <button key={c} type="button" className={`chip chip-wide${condition === c ? ' chip-on' : ''}`} aria-pressed={condition === c} onClick={() => setCondition(condition === c ? undefined : c)}>
              {t(`sos.cond.${c}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <pre className="sos-text" aria-label={t('sos.builder')}>{text}</pre>
      <div className="sos-actions">
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void copy()}>
          <Bi k={copied ? 'help.copied' : 'sos.copy'} />
        </button>
        <a className="btn btn-secondary btn-block" href={waShareUrl(text)} target="_blank" rel="noreferrer"><Bi k="sos.whatsapp" /></a>
        <a className="btn btn-secondary btn-block" href={tgShareUrl(text, pos ? mapsLink(pos.lat, pos.lng) : undefined)} target="_blank" rel="noreferrer"><Bi k="sos.telegram" /></a>
      </div>
    </div>
  );
}
