import { describe, expect, it } from "vitest";
import variantsData from "@/data/variants.json";
import titlesData from "@/data/titles.json";
import { compareNames, normalizeName } from "./name";
import type { ComparisonStatus, ReasonCode } from "./types";

const variants = variantsData.groups;
const titles = titlesData.titles;
const compare = (a: string, b: string) => compareNames(a, b, variants, titles);

// PRD §8 "Names" — the acceptance suite. Do not relax these; fix the engine instead.
const REFERENCE: [number, string, string, ComparisonStatus, ReasonCode][] = [
  [1, "Abubakar Sodiq Idris", "ABUBAKAR SODIQ IDRIS", "MATCH", "EXACT_MATCH"],
  [2, "Muhammad Bello", "Mohammed Bello", "REVIEW", "SPELLING_VARIANT"],
  [3, "Sodiq Abubakar Idris", "Abubakar Sodiq Idris", "REVIEW", "NAME_ORDER_DIFFERENT"],
  [4, "Aisha Yusuf", "Aisha Yusuf Ade", "REVIEW", "EXTRA_OR_MISSING_NAME"],
  [5, "A. Yusuf Bello", "Abdul Yusuf Bello", "REVIEW", "INITIAL_VS_FULL_NAME"],
  [6, "Ọlaitan Saheed", "Olaitan Saheed", "MATCH", "DIACRITIC_IGNORED"],
  [7, "Abubakar Idris", "Abubakr Idris", "REVIEW", "ONE_LETTER_DIFFERENCE"],
  [8, "Abu Bakar Idris", "Abubakar Idris", "REVIEW", "SPACING_VARIANT"],
  [9, "Fatima Bello", "Fatima Garba", "MISMATCH", "DIFFERENT_SURNAME_OR_GIVEN_NAME"],
  [10, "Ahmed Musa", "Musa Ahmed Ibrahim", "REVIEW", "NAME_ORDER_DIFFERENT"],
  [11, "Mr. Ibrahim Bello", "Ibrahim Bello", "MATCH", "TITLE_IGNORED"],
  [12, "Ibrahim-Bello Aliyu", "Ibrahim Bello Aliyu", "MATCH", "HYPHEN_AS_SPACE"],
];

describe("compareNames — PRD §8 reference cases", () => {
  it.each(REFERENCE)("#%i %s vs %s → %s (%s)", (_n, a, b, status, reason) => {
    const result = compare(a, b);
    expect(result.status).toBe(status);
    expect(result.reasonCode).toBe(reason);
  });

  it.each(REFERENCE)("#%i is symmetric (B vs A gives the same status)", (_n, a, b, status) => {
    expect(compare(b, a).status).toBe(status);
  });

  it("#10 reports both differences: order and extra name", () => {
    expect(compare("Ahmed Musa", "Musa Ahmed Ibrahim").reasons).toEqual([
      "NAME_ORDER_DIFFERENT",
      "EXTRA_OR_MISSING_NAME",
    ]);
  });
});

// Extra cases beyond the PRD, covering decisions made while implementing.
describe("compareNames — additional cases", () => {
  it("different initials are a MISMATCH, not a one-letter difference", () => {
    expect(compare("A. Bello", "B. Bello").status).toBe("MISMATCH");
  });

  it("an initial that doesn't fit the full name is a MISMATCH", () => {
    expect(compare("A. Yusuf Bello", "Bisi Yusuf Bello").status).toBe("MISMATCH");
  });

  it("Hausa hooked letters (ɗ, ƙ, ɓ, ƴ) compare equal to their plain forms", () => {
    expect(compare("Ɗanjuma Ƙasimu", "Danjuma Kasimu").status).toBe("MATCH");
    expect(compare("Ɓello Ƴusuf", "Bello Yusuf").status).toBe("MATCH");
    // Repeated calls must give the same answer (guards against stateful regexes).
    for (let i = 0; i < 3; i++) {
      expect(compare("Ɗanjuma Bello", "Danjuma Bello").reasonCode).toBe("DIACRITIC_IGNORED");
    }
  });

  it("apostrophes join, they don't split", () => {
    expect(compare("Sa'adatu Bello", "Saadatu Bello").status).toBe("MATCH");
  });

  it("titles are only ignored at the start of a name", () => {
    expect(compare("Alhaji Chief Musa Bello", "Musa Bello").status).toBe("MATCH");
    expect(compare("Musa Chief Bello", "Musa Bello").status).toBe("REVIEW");
  });

  it("a spacing difference next to other names is still REVIEW, not MISMATCH", () => {
    const result = compare("Abu Bakar Idris Musa", "Abubakar Idris");
    expect(result.status).toBe("REVIEW");
    expect(result.reasons).toEqual(["EXTRA_OR_MISSING_NAME", "SPACING_VARIANT"]);
  });

  it("a name that is only a title or empty never matches", () => {
    expect(compare("Mr.", "Mr.").status).toBe("MISMATCH");
    expect(compare("", "Ibrahim Bello").status).toBe("MISMATCH");
  });

  it("never returns MATCH when any REVIEW rule applies (no false comfort)", () => {
    for (const [, a, b, status] of REFERENCE) {
      if (status !== "MATCH") expect(compare(a, b).status).not.toBe("MATCH");
    }
  });
});

describe("normalizeName", () => {
  it("lowercases, strips diacritics, splits hyphens, drops punctuation and leading titles", () => {
    expect(normalizeName("  Dr.  Ọlá-Itán   SAHEED ", titles)).toEqual(["ola", "itan", "saheed"]);
  });
});
