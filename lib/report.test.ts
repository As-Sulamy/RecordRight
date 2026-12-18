import { describe, expect, it } from "vitest";
import guidanceJson from "@/data/guidance.json";
import variantsData from "@/data/variants.json";
import titlesData from "@/data/titles.json";
import { compareDocuments } from "@/lib/engine/compare";
import { analyzeReferences } from "@/lib/engine/anchor";
import { buildFixPlan } from "@/lib/engine/fixplan";
import type { DocumentEntry, GuidanceData } from "@/lib/engine/types";
import { en } from "@/lib/i18n/en";
import { buildIcs, daysUntil, docLabel, explainPair, groupPairs, isValidIsoDate, reportToText, summarize } from "./report";

const docs: DocumentEntry[] = [
  { id: "a", docType: "BIRTH_CERTIFICATE", fullName: "Aisha Yusuf Bello", dobDay: 12, dobMonth: 3, dobYear: 2003 },
  { id: "b", docType: "NIN", fullName: "Aisha Yusuf Bello", dobDay: 12, dobMonth: 3, dobYear: 2003 },
  { id: "c", docType: "BVN", fullName: "Aisha Garba", dobDay: 21, dobMonth: 3, dobYear: 2003 },
];
const comparisons = compareDocuments(docs, variantsData.groups, titlesData.titles, 2026);
const rows = groupPairs(docs, comparisons);

describe("groupPairs / summarize", () => {
  it("makes one row per pair, worst first, never green if anything differs", () => {
    expect(rows.map((r) => [r.pairId, r.status])).toEqual([
      ["a:c", "MISMATCH"],
      ["b:c", "MISMATCH"],
      ["a:b", "MATCH"],
    ]);
    expect(summarize(rows)).toEqual({ match: 1, review: 0, mismatch: 2 });
  });

  it("explains each differing field, or says both match", () => {
    expect(explainPair(rows[0], en)).toEqual([en.reasons.DIFFERENT_SURNAME_OR_GIVEN_NAME, en.reasons.DOB_DIGIT_SWAP]);
    expect(explainPair(rows[2], en)).toEqual([en.report.bothMatch]);
  });

  it("summary wording", () => {
    expect(en.report.summary(2, 1, 1)).toBe("2 pairs agree, 1 needs review, 1 mismatch");
    expect(en.report.summary(0, 2, 0)).toBe("2 need review");
  });
});

describe("docLabel", () => {
  it("numbers duplicate document types", () => {
    const twoNins: DocumentEntry[] = [docs[1], { ...docs[1], id: "b2" }];
    expect(docLabel(twoNins[1], twoNins, en)).toBe("NIN Slip / Card (2)");
    expect(docLabel(docs[0], docs, en)).toBe("Birth Certificate");
  });
});

describe("reportToText", () => {
  const g = guidanceJson as unknown as GuidanceData;
  const plan = buildFixPlan(docs, comparisons, analyzeReferences(docs, comparisons, g)!, null, g);
  const text = reportToText(docs, rows, plan, en);

  it("includes summary, every pair, the plan and the disclaimer", () => {
    expect(text).toContain("1 pair agrees, 2 mismatches");
    expect(text).toContain("[MISMATCH] Birth Certificate & BVN");
    expect(text).toContain("1. Correct your BVN");
    expect(text).toContain(en.plan.confirmFee);
    expect(text.trimEnd().endsWith(en.disclaimer)).toBe(true);
  });

  it("contains no names or dates of birth", () => {
    for (const fragment of ["Aisha", "Garba", "Bello", "2003", "12 Mar"]) expect(text).not.toContain(fragment);
  });

  it("lists name and date references separately when they differ", () => {
    const splitDocs: DocumentEntry[] = [
      { id: "a", docType: "BIRTH_CERTIFICATE", fullName: "Aisha Bello", dobDay: 12, dobMonth: 3, dobYear: 2003 },
      { id: "b", docType: "NIN", fullName: "Aisha Bello", dobDay: 21, dobMonth: 3, dobYear: 2003 },
      { id: "c", docType: "BVN", fullName: "Aisha Garba", dobDay: 2, dobMonth: 4, dobYear: 2003 },
    ];
    const splitComparisons = compareDocuments(splitDocs, variantsData.groups, titlesData.titles, 2026);
    const splitPlan = buildFixPlan(
      splitDocs,
      splitComparisons,
      { references: { name: "a", dob: "b" }, assumedFields: [] },
      null,
      g,
    );
    const splitText = reportToText(splitDocs, groupPairs(splitDocs, splitComparisons), splitPlan, en);
    expect(splitText).toContain(`${en.plan.nameReference}: Birth Certificate`);
    expect(splitText).toContain(`${en.plan.dateReference}: NIN Slip / Card`);
    expect(splitText).toContain(en.plan.conflictNotice);
    for (const fragment of ["Aisha", "Garba", "Bello", "2003", "12 Mar"]) expect(splitText).not.toContain(fragment);
  });
});

describe("isValidIsoDate", () => {
  it("accepts only real YYYY-MM-DD dates", () => {
    expect(isValidIsoDate("2027-01-20")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    for (const bad of ["20/01/2027", "2027-02-30", "2027-13-01", "27-01-20", "", "275760-01-01", "2027-1-20"]) {
      expect(isValidIsoDate(bad)).toBe(false);
    }
  });
});

describe("calendar", () => {
  it("counts whole days to the deadline", () => {
    const today = new Date(2026, 11, 11, 23, 30);
    expect(daysUntil("2026-12-25", today)).toBe(14);
    expect(daysUntil("2026-12-11", today)).toBe(0);
    expect(daysUntil("2026-12-10", today)).toBe(-1);
  });

  it("builds an all-day .ics event with a week-ahead reminder and escaped text", () => {
    const ics = buildIcs({
      isoDate: "2026-12-31",
      summary: "RecordRight: NYSC deadline",
      description: "Steps; check, then go",
      uid: "test",
      now: new Date(Date.UTC(2026, 11, 11, 10, 0, 0)),
    });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics).toContain("DTSTAMP:20261211T100000Z\r\n");
    expect(ics).toContain("TRIGGER:-P7D");
    expect(ics).toContain("DESCRIPTION:Steps\\; check\\, then go");
  });
});
