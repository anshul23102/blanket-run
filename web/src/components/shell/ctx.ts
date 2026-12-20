import { createContext, useContext, useSyncExternalStore } from 'react';
import { getShowBoth, subscribeShowBoth } from '../../lib/langPolicy';
import type { ColdNight } from '../../types';

/** True inside the shell frame: page headers then drop the controls the shell header already shows. */
export const ShellCtx = createContext<{ inShell: boolean; night: ColdNight | null }>({ inShell: false, night: null });
export const useShell = () => useContext(ShellCtx);

/** The "Show both languages" setting, live. */
export function useShowBoth(): boolean {
  return useSyncExternalStore(subscribeShowBoth, getShowBoth, () => false);
}
