'use client';

import { useGetMySalesQuery } from '@/features/analytics/hooks/use-my-sales';
import type { SalesDataPoint } from '@/features/analytics/types/sales.types';

const WINDOW_MONTHS = 6;

export interface RevenueSummary {
  total: number;
  currency: string;
  /** The monthly slots the total is summed from (the revenue chart plots these). */
  slots: SalesDataPoint[];
  isLoading: boolean;
}

// Revenue can't be summed across currencies without FX, so the overview shows the
// primary (largest, first) currency only; the per-currency breakdown lives on
// /dashboard/sales. The card and the chart share this so they can't disagree.
export function useRevenueSummary(): RevenueSummary {
  const { data, isLoading } = useGetMySalesQuery('month');
  const primary = data?.[0];
  const slots = (primary?.summary.data ?? []).slice(-WINDOW_MONTHS);
  return {
    total: slots.reduce((sum, p) => sum + p.revenue, 0),
    currency: primary?.currency ?? 'BRL',
    slots,
    isLoading,
  };
}

export function formatRevenue(value: number, currency: string): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency });
}
