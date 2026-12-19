import { Bi } from '../i18n';
import { MapIcon } from '../icons';
import { isApple, navLinks } from '../lib/nav';
import { routeShareText, tgShareUrl, waShareUrl } from '../lib/share';

/**
 * "Navigate" for a run card: one big button that opens the maps app the volunteer already has
 * (Google two-wheeler, or Apple Maps on iPhone), plus the other options and a share-to-group link.
 */
export function NavigateButton({ lat, lon, label }: { lat: number; lon: number; label?: string }) {
  const links = navLinks({ lat, lng: lon }, label);
  const apple = typeof navigator !== 'undefined' && isApple(navigator.userAgent, navigator.maxTouchPoints);
  const share = routeShareText({ label: label ?? 'Blanket Run', lat, lng: lon }, 'hi');
  return (
    <div className="nav-btn">
      <a className="btn btn-ghost btn-block btn-xl" href={apple ? links.apple : links.google} target="_blank" rel="noreferrer">
        <MapIcon size={22} />
        <Bi k="nav.go" />
      </a>
      <details className="nav-more">
        <summary className="muted"><Bi k="nav.geo" inline /></summary>
        <div className="nav-more-list">
          <a className="btn btn-ghost btn-small" href={links.google} target="_blank" rel="noreferrer"><Bi k="nav.google" /></a>
          <a className="btn btn-ghost btn-small" href={links.apple} target="_blank" rel="noreferrer"><Bi k="nav.apple" /></a>
          <a className="btn btn-ghost btn-small" href={links.geo}><Bi k="nav.geo" /></a>
          <a className="btn btn-ghost btn-small" href={waShareUrl(share)} target="_blank" rel="noreferrer"><span lang="en">WhatsApp</span> · <Bi k="nav.share_route" inline /></a>
          <a className="btn btn-ghost btn-small" href={tgShareUrl(share, links.google)} target="_blank" rel="noreferrer"><span lang="en">Telegram</span> · <Bi k="nav.share_route" inline /></a>
        </div>
      </details>
    </div>
  );
}
