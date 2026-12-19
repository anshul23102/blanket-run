// Volunteer data notice constants and device-side deletion. The server side of "Delete my data" is wired
// by the caller (a function prop on <Onboarding>); until the API route exists the device copy is cleared.
export const RETENTION_DAYS = 90;
export const CONSENT_KEY = 'br-consent-v1';

/** Remove everything Blanket Run keeps on this phone (keys that start with "br-"), including the consent mark. */
export function clearLocalData(ls: Storage = localStorage): void {
  const keys: string[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith('br-')) keys.push(k);
  }
  for (const k of keys) ls.removeItem(k);
}

export const hasConsented = (ls: Storage = localStorage) => ls.getItem(CONSENT_KEY) !== null;
export const saveConsent = (ls: Storage = localStorage, now = new Date()) => ls.setItem(CONSENT_KEY, now.toISOString());
