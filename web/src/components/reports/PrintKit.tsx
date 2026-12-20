import { useEffect } from 'react';
import { AskPosterA4, askUrl } from '../../print/AskPoster';
import { DeliverySlip } from '../../print/DeliverySlip';
import { Button } from '../ds';
import { Fit, usePageStyle } from './Fit';
import { Rx } from './Rx';
import { TokenBuilder } from './TokenBuilder';

export type PrintDoc = 'token' | 'poster' | 'slip';
export const PRINT_DOCS: PrintDoc[] = ['token', 'poster', 'slip'];

function PrintBar({ note }: { note: string }) {
  return (
    <div className="rp-controls no-print">
      <p className="rp-fine"><Rx k={note} /></p>
      <Button variant="primary" size="lg" icon="printer" onClick={() => window.print()}><Rx k="rp.print" inline /></Button>
      <p className="rp-fine"><Rx k="rp.print_tip" inline /></p>
    </div>
  );
}

/** The three things you print: the token card builder, the A4 how-to-ask poster, the blank delivery slip. */
export function PrintKit({ doc }: { doc: PrintDoc }) {
  usePageStyle(doc === 'slip' ? 'size: A4 portrait; margin: 12mm' : doc === 'poster' ? 'size: 210mm 297mm; margin: 0' : '');
  useEffect(() => {
    if (doc === 'token') return; // the builder sets its own paper size
    document.documentElement.dataset.print = doc === 'poster' ? 'ask' : 'slip';
    return () => void delete document.documentElement.dataset.print;
  }, [doc]);

  if (doc === 'token') return <TokenBuilder />;
  if (doc === 'poster') {
    return (
      <>
        <PrintBar note="rp.why_poster" />
        <div className="rp-preview">
          <p className="rp-fine no-print"><Rx k="rp.preview" inline /></p>
          <Fit widthMm={210}>
            <div className="print-area print-ask"><AskPosterA4 url={askUrl(`${location.origin}${location.pathname}`)} /></div>
          </Fit>
        </div>
      </>
    );
  }
  return (
    <>
      <PrintBar note="rp.why_slip" />
      <div className="rp-preview rp-slip">
        <p className="rp-fine no-print"><Rx k="rp.preview" inline /></p>
        <DeliverySlip items={{}} from="" to="" actions={false} />
      </div>
    </>
  );
}

