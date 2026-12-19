import { DeliverySlip } from '../print/DeliverySlip';

/** A blank delivery slip: the caretaker and volunteer fill it by hand and sign it. Counts only. */
export default function SlipPage() {
  return <DeliverySlip items={{}} from="" to="" onBack={() => { location.hash = '#/board'; }} />;
}
