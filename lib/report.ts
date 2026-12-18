// Report shaping, plain-text export and .ics calendar file. Pure functions; all client-side.

import type { Strings } from "@/lib/i18n";
import type { ComparisonStatus, DocumentEntry, EngineComparison, FixPlan, FixStep, ReasonCode } from "@/lib/engine/types";

const SEVERITY: Record<ComparisonStatus, number> = { MATCH: 0, REVIEW: 1, MISMATCH: 2 };

export const worstStatus = (statuses: ComparisonStatus[]): ComparisonStatus =>
  statuses.reduce<ComparisonStatus>((w, s) => (SEVERITY[s] > SEVERITY[w] ? s : w), "MATCH");

export interface PairRow {
  pairId: string;
  docA: DocumentEntry;
  docB: DocumentEntry;
  status: ComparisonStatus;
  name?: EngineComparison;
  dob?: EngineComparison;
}

/** One row per document pair, worst first (MISMATCH, REVIEW, MATCH), then in entry order. */
export function groupPairs(documents: DocumentEntry[], comparisons: EngineComparison[]): PairRow[] {
  const byId = new Map(documents.map((d) => [d.id, d]));
  const rows = new Map<string, PairRow>();
  for (const c of comparisons) {
    const docA = byId.get(c.docAId);
    const docB = byId.get(c.docBId);
    if (!docA || !docB) continue;
    const row = rows.get(c.pairId) ?? { pairId: c.pairId, docA, docB, status: "MATCH" as ComparisonStatus };
    row[c.field] = c;
    row.status = worstStatus([row.status, c.status]);
    rows.set(c.pairId, row);
  }
  return [...rows.values()]
    .map((row, index) => ({ row, index }))
    .sort((x, y) => SEVERITY[y.row.status] - SEVERITY[x.row.status] || x.index - y.index)
    .map(({ row }) => row);
}

export function summarize(rows: PairRow[]) {
  return {
    match: rows.filter((r) => r.status === "MATCH").length,
    review: rows.filter((r) => r.status === "REVIEW").length,
    mismatch: rows.filter((r) => r.status === "MISMATCH").length,
  };
}

/** The sentences explaining a pair: one per field that differs, or one "both match" line. */
export function explainPair(row: PairRow, s: Strings): string[] {
  const lines = [row.name, row.dob]
    .filter((c): c is EngineComparison => !!c && c.status !== "MATCH")
    .map((c) => s.reasons[c.reasonCode]);
  return lines.length > 0 ? lines : [s.report.bothMatch];
}

/** "Birth Certificate", or "NIN Slip / Card (2)" when the same type was entered twice. */
export function docLabel(doc: DocumentEntry, documents: DocumentEntry[], s: Strings): string {
  const sameType = documents.filter((d) => d.docType === doc.docType);
  const base = s.docTypes[doc.docType];
  return sameType.length > 1 ? `${base} (${sameType.indexOf(doc) + 1})` : base;
}

export const formatDob = (doc: DocumentEntry, s: Strings) =>
  `${doc.dobDay} ${s.months[doc.dobMonth - 1] ?? "?"} ${doc.dobYear}`;

export const reasonsText = (reasons: ReasonCode[], s: Strings) => reasons.map((r) => s.reasons[r]).join(" ");

/**
 * Plain-text report + plan for the clipboard. Deliberately contains no names or dates —
 * only document types, statuses and explanations — so a pasted copy exposes as little as possible.
 */
export function reportToText(documents: DocumentEntry[], rows: PairRow[], plan: FixPlan | null, s: Strings): string {
  const label = (id: string) => {
    const doc = documents.find((d) => d.id === id);
    return doc ? docLabel(doc, documents, s) : "";
  };
  const counts = summarize(rows);
  const out: string[] = [s.plan.textHeader, "", s.report.summary(counts.match, counts.review, counts.mismatch), ""];

  for (const row of rows) {
    out.push(`[${s.status[row.status]}] ${docLabel(row.docA, documents, s)} & ${docLabel(row.docB, documents, s)}`);
    for (const line of explainPair(row, s)) out.push(`  ${line}`);
  }

  if (plan && plan.steps.length > 0) {
    const refLabel = (id: string) => {
      const name = label(id);
      return name ? `${name} (${s.plan.textAnchor})` : "";
    };
    const nameRef = refLabel(plan.references.name);
    const dateRef = refLabel(plan.references.dob);
    const references =
      plan.references.name === plan.references.dob
        ? `${s.plan.nameReference} / ${s.plan.dateReference}: ${nameRef}`
        : `${s.plan.nameReference}: ${nameRef}; ${s.plan.dateReference}: ${dateRef}`;
    out.push("", `${s.plan.textPlanHeader} (${s.plan.suggestedOrder})`, references);
    if (plan.references.name !== plan.references.dob) out.push(s.plan.conflictNotice);
    for (const field of plan.assumedFields) {
      const doc = documents.find((d) => d.id === plan.references[field]);
      const fieldName = field === "name" ? s.plan.nameReference : s.plan.dateReference;
      if (doc) out.push(s.plan.assumedNotice(fieldName, label(doc.id)));
    }
    for (const step of plan.steps) {
      out.push("", `${step.step}. ${s.plan.stepTitle(label(step.docId))}`);
      out.push(`   ${s.plan.why}: ${reasonsText(step.reasons, s)}`);
      const where = [issuerName(step, s), step.office].filter(Boolean).join(", ");
      out.push(`   ${s.plan.whereToGo}: ${where ? `${where}. ` : ""}${step.office ? "" : s.plan.confirmOffice}`.trimEnd());
      const carry = [
        ...step.recordsToCarry.map((id) =>
          id === plan.references.name || id === plan.references.dob ? s.plan.carryAnchor(label(id)) : s.plan.carryRecord(label(id)),
        ),
        ...step.documentsToCarry,
      ];
      out.push(`   ${s.plan.documentsToCarry}: ${carry.join("; ")}`);
      const fee = [step.feeNote, step.estimatedTimeline].filter(Boolean).join(" · ");
      out.push(`   ${s.plan.feeTimeline}: ${fee || s.plan.confirmFee}`);
    }
  }

  out.push("", s.disclaimer);
  return out.join("\n");
}

/**
 * True only for a real YYYY-MM-DD date. Browsers without a date picker hand back whatever was typed
 * (e.g. "20/01/2027"), which would otherwise give a NaN countdown and a broken .ics file.
 */
export function isValidIsoDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Whole days from today to an ISO date (YYYY-MM-DD), in local time. Negative once passed. */
export function daysUntil(isoDate: string, today: Date): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - start) / 86_400_000);
}

const icsEscape = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const icsDate = (y: number, m: number, d: number) =>
  `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;

/** An all-day calendar event on the deadline, with a reminder a week before. Built and saved on-device. */
export function buildIcs(opts: { isoDate: string; summary: string; description: string; uid: string; now: Date }): string {
  const [y, m, d] = opts.isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const stamp = opts.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RecordRight//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${opts.uid}@recordright`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(y, m, d)}`,
    `DTEND;VALUE=DATE:${icsDate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate())}`,
    `SUMMARY:${icsEscape(opts.summary)}`,
    `DESCRIPTION:${icsEscape(opts.description)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P7D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(opts.summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/**
 * The issuing body in the user's language. guidance.json stays the source of truth for whether
 * there is one; the dictionaries only translate the name.
 */
export function issuerName(step: FixStep, s: Strings): string | null {
  if (!step.issuingBody) return null;
  return s.issuers[step.docType] ?? step.issuingBody;
}
