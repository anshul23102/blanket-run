import { DeliverySlip } from '../print/DeliverySlip';
import '../slip.css';
import '../print.css';
import '../reports.css';

/** #/slip: a blank delivery slip, kept as a deep link. The caretaker and volunteer fill it by hand and sign it. Counts only. */
export default function SlipPage() {
  return <DeliverySlip items={{}} from="" to="" onBack={() => { location.hash = '#/reports/print/slip'; }} />;
}
