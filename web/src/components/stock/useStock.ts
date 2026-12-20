import { useMemo } from 'react';
import { api, getMock, isDemo } from '../../api';
import { useLive } from '../../live';
import type { BoardNeed, Stock } from '../../types';

export interface StockData {
  stock: Stock[];
  needs: BoardNeed[];
  /** False when this role may not read the stock list (a collection point can only write). */
  readable: boolean;
  loading: boolean;
  error: boolean;
  refresh: () => void;
}

/**
 * Stock and open needs. Coordinators and volunteers read the board. A collection point cannot read it in the live app
 * (the stock route is write-only for points); in the demo the figures are read from the local mock so the page is not empty.
 */
export function useStock(canRead: boolean): StockData {
  const live = useLive('/stock-board', canRead ? api.board : () => Promise.resolve(null), [canRead]);
  const demoPeek = useMemo(() => (!canRead && isDemo() ? getMock().peek().stock : null), [canRead, live.updatedAt]);
  if (canRead) {
    return { stock: live.data?.stock ?? [], needs: live.data?.needs ?? [], readable: true, loading: !live.data && !live.error, error: !live.data && !!live.error, refresh: live.refresh };
  }
  return { stock: demoPeek ?? [], needs: [], readable: !!demoPeek, loading: false, error: false, refresh: live.refresh };
}
