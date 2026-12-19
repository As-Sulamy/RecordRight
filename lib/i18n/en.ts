// Turns a plain JSON dictionary (lib/i18n/{en,yo,ha}.json) into the Strings object the screens use.
// The JSON holds only text: "{name}" placeholders and {one, other} plural pairs. The few functions
// below fill those in, so translators never touch code and no string is built at runtime by an AI.

import type { ComparisonStatus, DeadlineReason, DocumentType, FixTier, ReasonCode } from "@/lib/engine/types";
import enJson from "./en.json";

export type Dictionary = typeof enJson;
type Plural = { one: string; other: string };

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
const plural = (p: Plural, n: number) => (n === 1 ? p.one : p.other);

export function compile(d: Dictionary) {
  return {
    /** The language this dictionary is actually written in (for the page's lang attribute). */
    langCode: d.langCode,
    appName: "RecordRight",
    tagline: d.tagline,
    disclaimer: d.disclaimer,
    header: d.header,
    languages: d.languages,
    consent: d.consent,
    landing: d.landing,
    language: d.language,
    entry: {
      ...d.entry,
      count: (n: number) => fill(d.entry.count, { n }),
      documentN: (n: number) => fill(d.entry.documentN, { n }),
      remove: (label: string) => fill(d.entry.remove, { label }),
      finishDoc: (label: string) => fill(d.entry.finishDoc, { label }),
    },
    checking: d.checking,
    error: d.error,
    docTypes: d.docTypes satisfies Record<DocumentType, string>,
    /** Who to see for each document, translated. Shown only when guidance.json names an issuer. */
    issuers: d.issuers satisfies Record<Exclude<DocumentType, "OTHER">, string> as Partial<Record<DocumentType, string>>,
    deadlineReasons: d.deadlineReasons satisfies Record<DeadlineReason, string>,
    months: d.months,
    status: d.status satisfies Record<ComparisonStatus, string>,
    // One sentence per reason. Calm, plain, never implies "safe" unless the status is MATCH.
    reasons: d.reasons satisfies Record<ReasonCode, string>,
    report: {
      title: d.report.title,
      compared: (pairs: number, records: number) => fill(plural(d.report.compared, pairs), { pairs, records }),
      summary: (match: number, review: number, mismatch: number) =>
        [
          match > 0 && fill(plural(d.report.summaryAgree, match), { n: match }),
          review > 0 && fill(plural(d.report.summaryReview, review), { n: review }),
          mismatch > 0 && fill(plural(d.report.summaryMismatch, mismatch), { n: mismatch }),
        ]
          .filter(Boolean)
          .join(d.report.summaryJoiner),
      summaryDetail: d.report.summaryDetail,
      bothMatch: d.report.bothMatch,
      seeFixPlan: d.report.seeFixPlan,
      allClearTitle: d.report.allClearTitle,
      allClearBody: (pairs: number) => fill(plural(d.report.allClearBody, pairs), { pairs }),
      checkAnotherDeadline: d.report.checkAnotherDeadline,
      editDocuments: d.report.editDocuments,
    },
    plan: {
      ...d.plan,
      tiers: d.plan.tiers satisfies Record<FixTier, string>,
      assumedNotice: (field: string, docType: string) => fill(d.plan.assumedNotice, { field, docType }),
      stepTitle: (docType: string) => fill(d.plan.stepTitle, { docType }),
      urgent: (reason: string) => fill(d.plan.urgent, { reason }),
      after: (steps: string) => fill(d.plan.after, { steps }),
      carryAnchor: (docType: string) => fill(d.plan.carryAnchor, { docType }),
      carryRecord: (docType: string) => fill(d.plan.carryRecord, { docType }),
      lastVerified: (date: string) => fill(d.plan.lastVerified, { date }),
      countdown: (days: number, reason: string) =>
        days > 0
          ? fill(plural(d.plan.countdownFuture, days), { days, reason })
          : days === 0
            ? fill(d.plan.countdownToday, { reason })
            : fill(d.plan.countdownPassed, { reason }),
      icsSummary: (reason: string) => fill(d.plan.icsSummary, { reason }),
      textAnchor: d.plan.textAnchor,
    },
  };
}

export const en = compile(enJson);
export type Strings = ReturnType<typeof compile>;
