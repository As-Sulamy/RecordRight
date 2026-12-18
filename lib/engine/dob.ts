// Date-of-birth validation and comparison — BUILD_ARCHITECTURE.md §4.3, PRD FR-4.
// Pure and deterministic. Never throws: impossible dates come back as status "INVALID".

import type { ComparisonStatus, ReasonCode } from "./types";

export interface Dob {
  day: number;
  month: number;
  year: number;
}

export const MIN_DOB_YEAR = 1900;

export type DobComparison =
  | { status: ComparisonStatus; reasonCode: ReasonCode }
  | { status: "INVALID"; reasonCode: "DOB_INVALID"; invalid: "A" | "B" | "BOTH" };

const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function daysInMonth(month: number, year: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/**
 * True for a real calendar date between 1900 and maxYear.
 * maxYear defaults to the current year; tests pass it explicitly so they don't drift.
 */
export function isValidDob({ day, month, year }: Dob, maxYear = new Date().getFullYear()): boolean {
  if (![day, month, year].every(Number.isInteger)) return false;
  if (year < MIN_DOB_YEAR || year > maxYear) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(month, year);
}

/** 3 → "03" → "30": the two digits of a day or month written the other way round. */
const reversed = (n: number) => Number(String(n).padStart(2, "0").split("").reverse().join(""));

export function compareDob(a: Dob, b: Dob, maxYear = new Date().getFullYear()): DobComparison {
  const aValid = isValidDob(a, maxYear);
  const bValid = isValidDob(b, maxYear);
  if (!aValid || !bValid) {
    return { status: "INVALID", reasonCode: "DOB_INVALID", invalid: !aValid && !bValid ? "BOTH" : !aValid ? "A" : "B" };
  }

  if (a.day === b.day && a.month === b.month && a.year === b.year) {
    return { status: "MATCH", reasonCode: "DOB_EXACT_MATCH" };
  }

  // Any year difference is a MISMATCH, even if day and month also look swapped.
  if (a.year !== b.year) return { status: "MISMATCH", reasonCode: "DOB_YEAR_DIFFERENT" };

  if (a.day === b.month && a.month === b.day) {
    return { status: "REVIEW", reasonCode: "DOB_DAY_MONTH_SWAPPED" };
  }

  const daySwapped = a.month === b.month && reversed(a.day) === b.day;
  const monthSwapped = a.day === b.day && reversed(a.month) === b.month;
  if (daySwapped || monthSwapped) return { status: "REVIEW", reasonCode: "DOB_DIGIT_SWAP" };

  return { status: "MISMATCH", reasonCode: "DOB_DAY_OR_MONTH_DIFFERENT" };
}
