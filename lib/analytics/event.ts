// Builds and sends the one anonymous event per report. Privacy is structural, not a promise:
//
//   1. toPairOutcomes() takes engine comparison rows (which never hold a name or a date) and
//      returns, per pair, only a status and reason codes — no pair ID, no document ID.
//   2. buildAnalyticsEvent() only ever sees those outcomes, the language and the deadline reason.
//      A name, date of birth or document ID is not in scope where the payload is constructed, so
//      a future edit cannot put one there without first changing these parameter types.

import type { ComparisonStatus, DeadlineReason, EngineComparison, Language, ReasonCode } from "@/lib/engine/types";
import type { AnalyticsEvent } from "./schema";

export interface PairOutcome {
  status: ComparisonStatus;
  /** Reason codes behind a REVIEW or MISMATCH. Empty for a MATCH. */
  reasonCodes: ReasonCode[];
}

const RANK: Record<ComparisonStatus, number> = { MATCH: 0, REVIEW: 1, MISMATCH: 2 };

export function toPairOutcomes(comparisons: readonly EngineComparison[]): PairOutcome[] {
  const byPair = new Map<string, PairOutcome>();
  for (const c of comparisons) {
    const outcome = byPair.get(c.pairId) ?? { status: "MATCH", reasonCodes: [] };
    if (RANK[c.status] > RANK[outcome.status]) outcome.status = c.status;
    if (c.status !== "MATCH") outcome.reasonCodes.push(c.reasonCode);
    byPair.set(c.pairId, outcome);
  }
  // Only the values leave; the Map keys (pair IDs) stay behind.
  return [...byPair.values()].map(({ status, reasonCodes }) => ({ status, reasonCodes: [...reasonCodes] }));
}

export function buildAnalyticsEvent(
  outcomes: readonly PairOutcome[],
  language: Language,
  deadlineReason: DeadlineReason | null,
  now: Date,
): AnalyticsEvent {
  const count = (status: ComparisonStatus) => outcomes.filter((o) => o.status === status).length;
  return {
    timestamp: now.toISOString(),
    language,
    statusCounts: { match: count("MATCH"), review: count("REVIEW"), mismatch: count("MISMATCH") },
    // Each code once, in a fixed order, so the list says what kinds of problem occurred without
    // hinting at how many documents or which pairs.
    mismatchReasonCodes: [...new Set(outcomes.flatMap((o) => o.reasonCodes))].sort(),
    deadlineReason,
  };
}

export const ANALYTICS_URL = "/api/v1/analytics/event";

/**
 * Fire and forget. Never awaited by the UI, never throws, never shows anything: if the network
 * is down or the server rejects the event, the user's report and fix plan are unaffected.
 */
export function sendAnalyticsEvent(event: AnalyticsEvent): void {
  try {
    if (typeof fetch !== "function") return;
    fetch(ANALYTICS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      keepalive: true, // still delivered if the tab closes straight after the report
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    }).catch(() => {});
  } catch {
    // Swallowed on purpose: analytics must never affect the app.
  }
}
