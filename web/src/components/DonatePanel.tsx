import { Bi, useI18n } from '../i18n';
import { Check } from '../icons';
import './helpStyles';
import { StatusTag } from './ds';
import { receiptLine, upiLink, type NgoPaymentProfile } from '../lib/donate';
import { QR } from '../print/TokenCard';

/**
 * Donate panel that never holds money: the NGO's own UPI link and QR, whether it issues 80G
 * receipts for money, its Darpan ID. Goods are never 80G-eligible. No PAN or Aadhaar anywhere.
 */
export function DonatePanel({ ngo, demo }: { ngo: NgoPaymentProfile; demo?: boolean }) {
  const { t, lang } = useI18n();
  const link = upiLink(ngo);
  return (
    <div className="donate">
      <p className="donate-rule"><Check size={20} /><Bi k="donate.never_holds" /></p>
      <dl className="donate-ngo">
        <div><dt><Bi k="donate.ngo" /></dt><dd lang="en">{ngo.name}</dd></div>
        <div><dt><Bi k="donate.darpan" /></dt><dd className="cell cell-sm">{ngo.darpanId}</dd></div>
      </dl>
      <p className="muted" lang={lang}>{t('donate.darpan_check')}</p>
      <p><StatusTag tone={ngo.has80G ? 'go' : 'stop'}><Bi k={ngo.has80G ? 'donate.80g_yes' : 'donate.80g_no'} inline /></StatusTag></p>
      {link ? (
        <div className="donate-pay">
          <a className="btn btn-primary btn-lg btn-block" href={link}><Bi k="donate.upi_pay" /></a>
          <p className="muted"><Bi k="donate.scan" /></p>
          <QR text={link} size={176} />
        </div>
      ) : (
        <p className="note"><Bi k="donate.not_configured" /></p>
      )}
      <p className="note"><Bi k="donate.goods_note" /></p>
      <p className="muted" lang="en">{receiptLine('goods', 'en')}</p>
      <p className="muted"><Bi k="donate.no_pan" /></p>
      {demo && <p className="donate-demo"><Bi k="donate.demo" /></p>}
    </div>
  );
}
