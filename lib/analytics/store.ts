// Where accepted events go: running totals in memory, as BUILD_ARCHITECTURE.md allows for the
// demo. Events are folded into counters and then dropped — no event is ever stored as a row, the
// exact timestamp is reduced to its day, and nothing survives a server restart.
//
// To keep totals across deploys later, swap this module for a hosted key-value store
// (e.g. Vercel KV) with the same shape. LEGAL_COMPLIANCE.md still needs a retention period then.

import type { AnalyticsEvent } from "./schema";

export interface AnalyticsTotals {
  events: number;
  byDay: Record<string, number>;
  byLanguage: Record<string, number>;
  byDeadlineReason: Record<string, number>;
  pairsByStatus: { match: number; review: number; mismatch: number };
  reportsWithReasonCode: Record<string, number>;
}

const empty = (): AnalyticsTotals => ({
  events: 0,
  byDay: {},
  byLanguage: {},
  byDeadlineReason: {},
  pairsByStatus: { match: 0, review: 0, mismatch: 0 },
  reportsWithReasonCode: {},
});

let totals = empty();
const bump = (record: Record<string, number>, key: string) => {
  record[key] = (record[key] ?? 0) + 1;
};

export function recordEvent(event: AnalyticsEvent): void {
  totals.events += 1;
  bump(totals.byDay, event.timestamp.slice(0, 10));
  bump(totals.byLanguage, event.language);
  bump(totals.byDeadlineReason, event.deadlineReason ?? "NONE");
  totals.pairsByStatus.match += event.statusCounts.match;
  totals.pairsByStatus.review += event.statusCounts.review;
  totals.pairsByStatus.mismatch += event.statusCounts.mismatch;
  for (const code of event.mismatchReasonCodes) bump(totals.reportsWithReasonCode, code);
}

/** A copy, for tests and for a future read-only developer view. */
export const getTotals = (): AnalyticsTotals => structuredClone(totals);
export const resetTotals = () => {
  totals = empty();
};
