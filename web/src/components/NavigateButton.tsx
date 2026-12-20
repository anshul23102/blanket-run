import { Bi } from '../i18n';
import { isApple, navLinks } from '../lib/nav';
import { routeShareText, tgShareUrl, waShareUrl } from '../lib/share';
import { LinkButton } from './ds';
import '../runs.css';

/**
 * "Navigate" for a run: one big secondary link that opens the maps app the volunteer already has
 * (Google two-wheeler, or Apple Maps on iPhone), plus the other options and a share-to-group link.
 * Secondary, not primary: the one primary on a run screen is the action in the sticky bar.
 */
export function NavigateButton({ lat, lon, label }: { lat: number; lon: number; label?: string }) {
  const links = navLinks({ lat, lng: lon }, label);
  const apple = typeof navigator !== 'undefined' && isApple(navigator.userAgent, navigator.maxTouchPoints);
  const share = routeShareText({ label: label ?? 'Blanket Run', lat, lng: lon }, 'hi');
  return (
    <div className="rn-nav">
      <LinkButton variant="secondary" size="lg" block icon="navigate" href={apple ? links.apple : links.google} target="_blank" rel="noreferrer" labelKey="nav.go" />
      <details className="rn-nav-more">
        <summary><Bi k="nav.geo" inline /></summary>
        <ul className="rn-nav-list">
          <li><a href={links.google} target="_blank" rel="noreferrer"><Bi k="nav.google" /></a></li>
          <li><a href={links.apple} target="_blank" rel="noreferrer"><Bi k="nav.apple" /></a></li>
          <li><a href={links.geo}><Bi k="nav.geo" /></a></li>
          <li><a href={waShareUrl(share)} target="_blank" rel="noreferrer"><span lang="en">WhatsApp</span> · <Bi k="nav.share_route" inline /></a></li>
          <li><a href={tgShareUrl(share, links.google)} target="_blank" rel="noreferrer"><span lang="en">Telegram</span> · <Bi k="nav.share_route" inline /></a></li>
        </ul>
      </details>
    </div>
  );
}
