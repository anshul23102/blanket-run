import { describe, it, expect } from 'vitest';
import { upiLink, isValidVpa, receiptLine, type NgoPaymentProfile } from '../src/lib/donate';

const ngo: NgoPaymentProfile = { name: 'Demo Relief Trust', vpa: 'demo.relief@okhdfcbank', has80G: true, darpanId: 'DL/2020/0123456' };

describe('donate panel helpers (never hold money)', () => {
  it('builds a upi:// link from the NGO profile only', () => {
    const u = new URL(upiLink(ngo, { amount: 300, note: '1 blanket' })!);
    expect(u.protocol).toBe('upi:');
    expect(u.host).toBe('pay');
    expect(u.searchParams.get('pa')).toBe('demo.relief@okhdfcbank');
    expect(u.searchParams.get('pn')).toBe('Demo Relief Trust');
    expect(u.searchParams.get('am')).toBe('300');
    expect(u.searchParams.get('cu')).toBe('INR');
    expect(u.searchParams.get('tn')).toBe('1 blanket');
  });
  it('amount optional; invalid amounts dropped', () => {
    expect(upiLink(ngo)!.includes('am=')).toBe(false);
    expect(upiLink(ngo, { amount: -5 })!.includes('am=')).toBe(false);
    expect(upiLink(ngo, { amount: 12.5 })).toContain('am=12.5');
  });
  it('VPA validation; null when the NGO has no VPA', () => {
    expect(isValidVpa('a.b-c_d@okaxis')).toBe(true);
    expect(isValidVpa('no spaces@bank')).toBe(false);
    expect(isValidVpa('nohandle')).toBe(false);
    expect(upiLink({ ...ngo, vpa: '' })).toBeNull();
    expect(upiLink({ ...ngo, vpa: 'bad vpa' })).toBeNull();
  });
  it('profile type has no field for PAN or Aadhaar', () => {
    expect(Object.keys(ngo).sort()).toEqual(['darpanId', 'has80G', 'name', 'vpa']);
  });
  it('goods receipts say they are not an 80G certificate', () => {
    expect(receiptLine('goods', 'en')).toMatch(/not an 80G certificate/i);
    expect(receiptLine('goods', 'hi')).toContain('80G प्रमाणपत्र नहीं');
    expect(receiptLine('money', 'en')).toMatch(/issued by the NGO/i);
  });
});
