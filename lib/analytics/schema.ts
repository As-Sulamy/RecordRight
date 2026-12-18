// The one request body the server accepts (docs/API_CONTRACT.md, POST /api/v1/analytics/event),
// and its validator. Shared by the client that builds the event and the route that checks it.
//
// The validator is an allow-list: any field not named here, any extra key inside statusCounts,
// any value outside the listed enums, and any free text at all is rejected. There is no field a
// name, date of birth, document ID or ID number could travel in.

import type { ComparisonStatus, DeadlineReason, Language, ReasonCode } from "@/lib/engine/types";

export interface AnalyticsEvent {
  timestamp: string;
  language: Language;
  statusCounts: { match: number; review: number; mismatch: number };
  mismatchReasonCodes: ReasonCode[];
  deadlineReason?: DeadlineReason | null;
}

// Records keyed by each union member, so adding a value to the union without listing it here
// is a type error rather than a silent rejection.
const LANGUAGES: Record<Language, true> = {
  en: true,
  yo: true,
  ha: true,
  nup: true,
  bba: true,
  bus: true,
  ful: true,
};
const DEADLINE_REASONS: Record<DeadlineReason, true> = { NYSC: true, SCHOLARSHIP: true, PASSPORT: true, JOB: true, OTHER: true };
export const REASON_CODES: Record<ReasonCode, true> = {
  EXACT_MATCH: true,
  TITLE_IGNORED: true,
  DIACRITIC_IGNORED: true,
  HYPHEN_AS_SPACE: true,
  SPELLING_VARIANT: true,
  NAME_ORDER_DIFFERENT: true,
  EXTRA_OR_MISSING_NAME: true,
  INITIAL_VS_FULL_NAME: true,
  ONE_LETTER_DIFFERENCE: true,
  SPACING_VARIANT: true,
  DIFFERENT_SURNAME_OR_GIVEN_NAME: true,
  DOB_EXACT_MATCH: true,
  DOB_DAY_MONTH_SWAPPED: true,
  DOB_DIGIT_SWAP: true,
  DOB_YEAR_DIFFERENT: true,
  DOB_DAY_OR_MONTH_DIFFERENT: true,
  DOB_INVALID: true,
};
export const STATUSES: Record<ComparisonStatus, true> = { MATCH: true, REVIEW: true, MISMATCH: true };

/** 2–8 documents give at most 28 pairs (8 × 7 / 2). */
export const MAX_PAIRS = 28;
/** A valid event is ~300 bytes; anything far bigger is not one. */
export const MAX_BODY_BYTES = 2048;

const TOP_LEVEL_KEYS = ["timestamp", "language", "statusCounts", "mismatchReasonCodes", "deadlineReason"];
const REQUIRED_KEYS = ["timestamp", "language", "statusCounts", "mismatchReasonCodes"];
const COUNT_KEYS = ["match", "review", "mismatch"];
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

export type Validation = { ok: true; event: AnalyticsEvent } | { ok: false; error: string };

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_PAIRS;

/**
 * Error messages name the rule that failed, never the offending value: if a bug ever did put a
 * name in a request, the server log must not become a copy of it.
 */
export function validateAnalyticsEvent(body: unknown): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (!isPlainObject(body)) return fail("body must be a JSON object");

  const unknown = Object.keys(body).filter((k) => !TOP_LEVEL_KEYS.includes(k));
  if (unknown.length > 0) return fail(`${unknown.length} unknown field(s)`);
  for (const k of REQUIRED_KEYS) if (!has(body, k)) return fail(`missing ${k}`);

  const { timestamp, language, statusCounts, mismatchReasonCodes } = body;

  if (typeof timestamp !== "string" || !ISO_UTC.test(timestamp) || Number.isNaN(Date.parse(timestamp)))
    return fail("timestamp must be an ISO 8601 UTC time");

  if (typeof language !== "string" || !has(LANGUAGES, language)) return fail("language is not supported");

  if (!isPlainObject(statusCounts)) return fail("statusCounts must be an object");
  const countKeys = Object.keys(statusCounts);
  if (countKeys.length !== COUNT_KEYS.length || !COUNT_KEYS.every((k) => has(statusCounts, k)))
    return fail("statusCounts must have exactly match, review and mismatch");
  if (!COUNT_KEYS.every((k) => isCount(statusCounts[k]))) return fail(`statusCounts must be integers 0–${MAX_PAIRS}`);
  const total = (statusCounts.match as number) + (statusCounts.review as number) + (statusCounts.mismatch as number);
  if (total < 1 || total > MAX_PAIRS) return fail(`statusCounts must add up to 1–${MAX_PAIRS} pairs`);

  if (!Array.isArray(mismatchReasonCodes)) return fail("mismatchReasonCodes must be an array");
  if (mismatchReasonCodes.length > Object.keys(REASON_CODES).length) return fail("too many mismatchReasonCodes");
  if (!mismatchReasonCodes.every((c) => typeof c === "string" && has(REASON_CODES, c)))
    return fail("mismatchReasonCodes contains something that is not a reason code");
  if (new Set(mismatchReasonCodes).size !== mismatchReasonCodes.length) return fail("mismatchReasonCodes repeats a code");

  let deadlineReason: DeadlineReason | null = null;
  if (has(body, "deadlineReason") && body.deadlineReason !== null) {
    if (typeof body.deadlineReason !== "string" || !has(DEADLINE_REASONS, body.deadlineReason))
      return fail("deadlineReason is not a listed reason");
    deadlineReason = body.deadlineReason as DeadlineReason;
  }

  // Rebuilt field by field, so nothing the client sent is passed on by reference.
  return {
    ok: true,
    event: {
      timestamp,
      language: language as Language,
      statusCounts: {
        match: statusCounts.match as number,
        review: statusCounts.review as number,
        mismatch: statusCounts.mismatch as number,
      },
      mismatchReasonCodes: [...(mismatchReasonCodes as ReasonCode[])],
      deadlineReason,
    },
  };
}
