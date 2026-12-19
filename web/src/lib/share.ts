// Share links and clipboard. WhatsApp and Telegram are opened by the volunteer; nothing is posted by us.
import { googleNavUrl, type LatLng } from './nav';

export const waShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** t.me/share/url requires a url; when there is none we pass the project name as a placeholder link text. */
export function tgShareUrl(text: string, url = 'https://blanket-run.invalid'): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

export const smsUrl = (text: string) => `sms:?&body=${encodeURIComponent(text)}`;

/** "Run sheet" line for a coordinator group: where to go and one tap to navigate. */
export function routeShareText(stop: LatLng & { label: string }, lang: 'hi' | 'en'): string {
  const head = lang === 'hi' ? 'अगला पड़ाव' : 'Next stop';
  return `${head}: ${stop.label}\n${googleNavUrl(stop)}\n— Blanket Run`;
}

/** Clipboard with a fallback for old WebViews and non-secure contexts. Resolves true on success. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
