// Donate panel helpers. Blanket Run NEVER holds money: the payment goes straight to the NGO's own
// UPI handle (VPA). The profile type has no field for PAN, Aadhaar or any bank detail on purpose.
import { translate } from '../i18n';

export interface NgoPaymentProfile {
  name: string;
  /** The NGO's own UPI VPA, e.g. relief@okhdfcbank. */
  vpa: string;
  /** Whether the NGO issues 80G receipts for money gifts. Goods are never 80G-eligible. */
  has80G: boolean;
  /** NGO Darpan unique ID, shown as a trust signal and checked by hand. */
  darpanId: string;
}

export const isValidVpa = (v: string) => /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(v);

/** upi://pay deep link (also the QR payload). null when the NGO has no valid VPA. */
export function upiLink(ngo: NgoPaymentProfile, opts: { amount?: number; note?: string } = {}): string | null {
  if (!isValidVpa(ngo.vpa)) return null;
  const q: string[] = [`pa=${encodeURIComponent(ngo.vpa)}`, `pn=${encodeURIComponent(ngo.name)}`];
  if (typeof opts.amount === 'number' && Number.isFinite(opts.amount) && opts.amount > 0) q.push(`am=${opts.amount}`);
  q.push('cu=INR');
  if (opts.note) q.push(`tn=${encodeURIComponent(opts.note.slice(0, 80))}`);
  return `upi://pay?${q.join('&')}`;
}

export function receiptLine(kind: 'goods' | 'money', lang: 'hi' | 'en'): string {
  return translate(lang, kind === 'goods' ? 'donate.receipt_goods' : 'donate.receipt_money');
}
