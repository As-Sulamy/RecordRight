import { describe, expect, it } from "vitest";
import { compareDob, isValidDob, type Dob } from "./dob";

/** "DD/MM/YYYY" → Dob, exactly as the PRD writes dates. */
const d = (s: string): Dob => {
  const [day, month, year] = s.split("/").map(Number);
  return { day, month, year };
};
const MAX_YEAR = 2026; // pinned so tests don't change with the calendar
const compare = (a: string, b: string) => compareDob(d(a), d(b), MAX_YEAR);

// PRD §8 "Dates of birth" — the acceptance suite. Do not relax these; fix the engine instead.
describe("compareDob — PRD §8 reference cases", () => {
  it.each([
    ["12/03/2003", "12/03/2003", "MATCH", "DOB_EXACT_MATCH"],
    ["03/12/2003", "12/03/2003", "REVIEW", "DOB_DAY_MONTH_SWAPPED"],
    ["12/03/2003", "21/03/2003", "REVIEW", "DOB_DIGIT_SWAP"],
    ["12/03/2003", "12/03/2004", "MISMATCH", "DOB_YEAR_DIFFERENT"],
  ])("%s vs %s → %s (%s)", (a, b, status, reason) => {
    const result = compare(a, b);
    expect(result.status).toBe(status);
    expect(result.reasonCode).toBe(reason);
    expect(compare(b, a).status).toBe(status); // symmetric
  });

  it("31/02/2003 vs any → invalid date, not a status", () => {
    for (const other of ["12/03/2003", "31/02/2003", "01/01/1990"]) {
      expect(compare("31/02/2003", other)).toEqual({ status: "INVALID", reasonCode: "DOB_INVALID", invalid: other === "31/02/2003" ? "BOTH" : "A" });
    }
    expect(compare("12/03/2003", "31/02/2003")).toMatchObject({ status: "INVALID", invalid: "B" });
  });
});

describe("compareDob — additional cases", () => {
  it("a digit swap in the month is REVIEW (01 ↔ 10)", () => {
    expect(compare("05/01/2003", "05/10/2003")).toMatchObject({ status: "REVIEW", reasonCode: "DOB_DIGIT_SWAP" });
  });

  it("a single-digit day counts as two digits (03 ↔ 30)", () => {
    expect(compare("03/04/2003", "30/04/2003")).toMatchObject({ status: "REVIEW", reasonCode: "DOB_DIGIT_SWAP" });
  });

  it("a different day or month that isn't a swap is a MISMATCH", () => {
    expect(compare("12/03/2003", "13/03/2003")).toMatchObject({ status: "MISMATCH", reasonCode: "DOB_DAY_OR_MONTH_DIFFERENT" });
    expect(compare("12/03/2003", "12/04/2003")).toMatchObject({ status: "MISMATCH", reasonCode: "DOB_DAY_OR_MONTH_DIFFERENT" });
  });

  it("a different year is a MISMATCH even if day and month are also swapped", () => {
    expect(compare("03/12/2003", "12/03/2004")).toMatchObject({ status: "MISMATCH", reasonCode: "DOB_YEAR_DIFFERENT" });
  });

  it("swapping identical day and month is just an exact match", () => {
    expect(compare("05/05/2003", "05/05/2003").reasonCode).toBe("DOB_EXACT_MATCH");
  });
});

describe("isValidDob", () => {
  it("handles leap years", () => {
    expect(isValidDob(d("29/02/2004"), MAX_YEAR)).toBe(true);
    expect(isValidDob(d("29/02/2000"), MAX_YEAR)).toBe(true);
    expect(isValidDob(d("29/02/2003"), MAX_YEAR)).toBe(false);
    expect(isValidDob(d("29/02/1900"), MAX_YEAR)).toBe(false);
  });

  it("rejects days and months out of range", () => {
    for (const s of ["00/01/2003", "32/01/2003", "31/04/2003", "01/00/2003", "01/13/2003"]) {
      expect(isValidDob(d(s), MAX_YEAR)).toBe(false);
    }
  });

  it("rejects years before 1900 or after the current year", () => {
    expect(isValidDob(d("01/01/1899"), MAX_YEAR)).toBe(false);
    expect(isValidDob(d("01/01/1900"), MAX_YEAR)).toBe(true);
    expect(isValidDob(d("31/12/2026"), MAX_YEAR)).toBe(true);
    expect(isValidDob(d("01/01/2027"), MAX_YEAR)).toBe(false);
  });

  it("rejects blanks, decimals and non-numbers", () => {
    for (const bad of [NaN, 1.5, -3, Infinity]) {
      expect(isValidDob({ day: bad, month: 3, year: 2003 }, MAX_YEAR)).toBe(false);
    }
  });
});

describe("compareDob never throws", () => {
  it("for every day 0–32, month 0–13, year 1899–2027 against a fixed date", () => {
    const fixed = d("12/03/2003");
    for (let year = 1899; year <= 2027; year++) {
      for (let month = 0; month <= 13; month++) {
        for (let day = 0; day <= 32; day++) {
          const result = compareDob({ day, month, year }, fixed, MAX_YEAR);
          expect(["MATCH", "REVIEW", "MISMATCH", "INVALID"]).toContain(result.status);
        }
      }
    }
  });
});
