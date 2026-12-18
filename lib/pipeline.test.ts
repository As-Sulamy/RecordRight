// Fuzz test for the whole Check path: whatever a user types, tapping Check must never crash.
// Uses a fixed-seed generator so any failure is reproducible.

import { describe, expect, it } from "vitest";
import guidanceJson from "@/data/guidance.json";
import titlesData from "@/data/titles.json";
import variantsData from "@/data/variants.json";
import { compareDocuments } from "@/lib/engine/compare";
import { buildFixPlan } from "@/lib/engine/fixplan";
import { analyzeReferences } from "@/lib/engine/anchor";
import type { DeadlineReason, DocumentEntry, DocumentType, GuidanceData } from "@/lib/engine/types";
import { en } from "@/lib/i18n/en";
import { groupPairs, reportToText } from "@/lib/report";

const guidance = guidanceJson as unknown as GuidanceData;

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const PIECES = [
  "Muhammad", "Mohammed", "Abubakar", "Abu", "Bakar", "Ọlaitan", "Ɗanjuma", "Sa'adatu", "A.", "B",
  "Mr.", "Alhaji", "Chief", "Bello-Idris", "  ", "-", ".", "", "Ìbí", "ÀÁÂ", "x", "Ibrahim", "Yusuph",
  "Ñoño", "Ⅻ", "😀", "\t", "Ade", "Ada", "O'Neil",
];
const TYPES: DocumentType[] = [
  "BIRTH_CERTIFICATE", "SCHOOL_TESTIMONIAL", "WAEC_NECO", "JAMB", "NIN", "BVN", "PASSPORT", "UNIVERSITY_RECORD", "OTHER",
];
const DEADLINES: (DeadlineReason | null)[] = [null, "NYSC", "SCHOLARSHIP", "PASSPORT", "JOB", "OTHER"];

describe("the Check path never crashes", () => {
  it("over 3,000 random document sets, every anchor and deadline", { timeout: 60_000 }, () => {
    const rand = rng(20261211);
    const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

    for (let run = 0; run < 3000; run++) {
      const count = 2 + Math.floor(rand() * 7); // 2–8 documents
      const docs: DocumentEntry[] = Array.from({ length: count }, (_, i) => ({
        id: `d${i}`,
        docType: pick(TYPES),
        fullName: Array.from({ length: Math.floor(rand() * 5) }, () => pick(PIECES)).join(pick([" ", "", "-"])),
        dobDay: Math.floor(rand() * 34) - 1,
        dobMonth: Math.floor(rand() * 15) - 1,
        dobYear: 1890 + Math.floor(rand() * 150),
      }));

      const comparisons = compareDocuments(docs, variantsData.groups, titlesData.titles, 2026);
      const rows = groupPairs(docs, comparisons);
      expect(rows.length).toBe((count * (count - 1)) / 2);

      const deadline = pick(DEADLINES);
      expect(analyzeReferences(docs, comparisons, guidance)).not.toBeNull();
      for (const anchor of docs) {
        const references = { name: anchor.id, dob: anchor.id };
        const plan = buildFixPlan(docs, comparisons, { references, assumedFields: [] }, deadline, guidance);
        expect(plan.steps.every((s) => s.docId !== anchor.id)).toBe(true);
        expect(plan.steps.map((s) => s.step)).toEqual(plan.steps.map((_, i) => i + 1));
        expect(() => reportToText(docs, rows, plan, en)).not.toThrow();
      }
      if (docs.length >= 2) {
        const references = { name: docs[0].id, dob: docs[1].id };
        const split = buildFixPlan(docs, comparisons, { references, assumedFields: [] }, deadline, guidance);
        expect(() => reportToText(docs, rows, split, en)).not.toThrow();
      }
    }
  });
});
