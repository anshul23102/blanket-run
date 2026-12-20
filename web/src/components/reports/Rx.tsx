import { Stacked } from '../../i18n';
import { rp } from '../../lib/reportsText';

/** The active language from the Reports strings; both only under "Show both languages" (lib/langPolicy.ts). */
export function Rx({ k, v, inline, className, dual }: { k: string; v?: Record<string, string | number>; inline?: boolean; className?: string; dual?: boolean }) {
  return <Stacked k={k} dual={dual} inline={inline} className={className} text={(l) => rp(l, k, v)} />;
}
