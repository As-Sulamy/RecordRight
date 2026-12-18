import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import guidanceJson from "@/data/guidance.json";
import variantsData from "@/data/variants.json";
import titlesData from "@/data/titles.json";
import { compareDocuments } from "./compare";
import { buildFixPlan } from "./fixplan";
import { analyzeReferences } from "./anchor";
import type { DeadlineReason, DocumentEntry, DocumentType, FieldReferences, GuidanceData } from "./types";

const guidance = guidanceJson as unknown as GuidanceData;

let nextId = 0;
const doc = (docType: DocumentType, fullName: string, dob: string): DocumentEntry => {
  const [dobDay, dobMonth, dobYear] = dob.split("/").map(Number);
  return { id: `d${++nextId}`, docType, fullName, dobDay, dobMonth, dobYear };
};

const comparisonsFor = (docs: DocumentEntry[]) => compareDocuments(docs, variantsData.groups, titlesData.titles, 2026);
const plan = (
  docs: DocumentEntry[],
  refs: FieldReferences | string,
  deadline: DeadlineReason | null = null,
  g = guidance,
) =>
  buildFixPlan(
    docs,
    comparisonsFor(docs),
    {
      references: typeof refs === "string" ? { name: refs, dob: refs } : refs,
      assumedFields: [],
    },
    deadline,
    g,
  );

/** Deep copy of the real guidance with some fields overridden, for ordering tests. */
const withGuidance = (edit: (g: GuidanceData) => void): GuidanceData => {
  const g = structuredClone(guidance);
  edit(g);
  return g;
};

describe("buildFixPlan — PROMPT_SEQUENCE Prompt 4 acceptance", () => {
  it("FR-6: three records, one differs from the anchor → that record is listed first, with why", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Aisha Yusuf Bello", "12/03/2003");
    const nin = doc("NIN", "Aisha Yusuf Bello", "12/03/2003");
    const waec = doc("WAEC_NECO", "Aisha Yusuf Bello", "03/12/2003");
    const result = plan([birth, nin, waec], birth.id);

    expect(result.references).toEqual({ name: birth.id, dob: birth.id });
    expect(result.steps).toHaveLength(1);
    expect(result.steps[0]).toMatchObject({
      step: 1,
      docId: waec.id,
      status: "REVIEW",
      reasons: ["DOB_DAY_MONTH_SWAPPED"],
      recordsToCarry: [birth.id, waec.id],
    });
  });

  it("no records differ → empty plan", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Mr. Ibrahim Bello", "12/03/2003");
    const nin = doc("NIN", "Ibrahim Bello", "12/03/2003");
    expect(plan([birth, nin], birth.id).steps).toEqual([]);
  });

  it("no file in the fix-plan path calls an order 'mandatory'", () => {
    for (const file of ["lib/engine/fixplan.ts", "data/guidance.json"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/mandatory/i);
    }
  });
});

describe("buildFixPlan — ordering", () => {
  it("combines name and date reasons and keeps the worst status", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Fatima Bello", "12/03/2003");
    const bvn = doc("BVN", "Fatima Garba", "21/03/2003");
    expect(plan([birth, bvn], birth.id).steps[0]).toMatchObject({
      status: "MISMATCH",
      reasons: ["DIFFERENT_SURNAME_OR_GIVEN_NAME", "DOB_DIGIT_SWAP"],
    });
  });

  it("a sourced dependency (JAMB after NIN) wins over the order records were entered in", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Sodiq Idris", "12/03/2003");
    const jamb = doc("JAMB", "Sodiq Idris", "12/03/2004");
    const nin = doc("NIN", "Sodiq Idris", "12/03/2004");
    const steps = plan([birth, jamb, nin], birth.id).steps;
    expect(steps.map((s) => s.docId)).toEqual([nin.id, jamb.id]);
    expect(steps[1].afterDocIds).toEqual([nin.id]);
  });

  it("a dependency also wins over the deadline reason", () => {
    const g = withGuidance((g) => (g.deadlineRelevance.NYSC = ["JAMB"]));
    const birth = doc("BIRTH_CERTIFICATE", "Sodiq Idris", "12/03/2003");
    const jamb = doc("JAMB", "Sodiq Idris", "12/03/2004");
    const nin = doc("NIN", "Sodiq Idris", "12/03/2004");
    const steps = plan([birth, jamb, nin], birth.id, "NYSC", g).steps;
    expect(steps.map((s) => s.docId)).toEqual([nin.id, jamb.id]);
    expect(steps[1].urgent).toBe(true);
  });

  it("a dependency with no source is ignored", () => {
    const g = withGuidance((g) => (g.routes.JAMB.dependsOn = [{ docType: "NIN", source: null }]));
    const birth = doc("BIRTH_CERTIFICATE", "Sodiq Idris", "12/03/2003");
    const jamb = doc("JAMB", "Sodiq Idris", "12/03/2004");
    const nin = doc("NIN", "Sodiq Idris", "12/03/2004");
    const steps = plan([birth, jamb, nin], birth.id, null, g).steps;
    // Without the dependency, tier decides: NIN (PRIMARY_ANCHOR) before JAMB (DOWNSTREAM).
    expect(steps.map((s) => s.docId)).toEqual([nin.id, jamb.id]);
    expect(steps[1].afterDocIds).toEqual([]);
  });

  it("the deadline reason moves the most relevant record to the top and flags it", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const bvn = doc("BVN", "Aisha Bello", "12/03/2004");
    const waec = doc("WAEC_NECO", "Aisha Bello", "12/03/2004");
    const docs = [birth, bvn, waec];

    const nysc = plan(docs, birth.id, "NYSC").steps;
    expect(nysc.map((s) => [s.docId, s.urgent])).toEqual([[waec.id, true], [bvn.id, false]]);

    const job = plan(docs, birth.id, "JOB").steps;
    expect(job.map((s) => [s.docId, s.urgent])).toEqual([[bvn.id, true], [waec.id, false]]);
  });

  it("with no deadline, fewer things to bring comes first", () => {
    const g = withGuidance((g) => {
      g.routes.BVN.whatToBring = ["a", "b", "c"];
      g.routes.WAEC_NECO.whatToBring = ["a"];
    });
    const birth = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const bvn = doc("BVN", "Aisha Bello", "12/03/2004");
    const waec = doc("WAEC_NECO", "Aisha Bello", "12/03/2004");
    expect(plan([birth, bvn, waec], birth.id, null, g).steps.map((s) => s.docId)).toEqual([waec.id, bvn.id]);
  });

  it("a dependency loop in the data never hangs or throws", () => {
    const g = withGuidance((g) => (g.routes.NIN.dependsOn = [{ docType: "JAMB", source: "test" }]));
    const birth = doc("BIRTH_CERTIFICATE", "Sodiq Idris", "12/03/2003");
    const jamb = doc("JAMB", "Sodiq Idris", "12/03/2004");
    const nin = doc("NIN", "Sodiq Idris", "12/03/2004");
    expect(plan([birth, jamb, nin], birth.id, null, g).steps).toHaveLength(2);
  });
});

describe("buildFixPlan — honest guidance", () => {
  it("passes unverified fields through as null instead of inventing text", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const nin = doc("NIN", "Aisha Bello", "12/03/2004");
    expect(plan([birth, nin], birth.id).steps[0]).toMatchObject({
      issuingBody: "National Identity Management Commission (NIMC)",
      office: null,
      documentsToCarry: [],
      feeNote: null,
      estimatedTimeline: null,
      lastVerifiedOn: null,
    });
  });

  it("an anchor id that isn't one of the documents gives an empty plan, not a crash", () => {
    const birth = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const nin = doc("NIN", "Aisha Bello", "12/03/2004");
    expect(plan([birth, nin], "nope").steps).toEqual([]);
  });
});

describe("analyzeReferences", () => {
  it("picks a document that agrees with another on both fields", () => {
    const a = doc("SCHOOL_TESTIMONIAL", "Aisha Garba", "12/03/2003");
    const b = doc("NIN", "Aisha Bello", "21/03/2003");
    const c = doc("WAEC_NECO", "Aisha Bello", "21/03/2003");
    expect(analyzeReferences([a, b, c], comparisonsFor([a, b, c]), guidance)).toEqual({
      references: { name: c.id, dob: c.id },
      assumedFields: [],
    });
  });

  it("splits the references when the name and date groups differ", () => {
    const a = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const b = doc("NIN", "Aisha Bello", "21/03/2003");
    const c = doc("BVN", "Aisha Garba", "21/03/2003");
    expect(analyzeReferences([a, b, c], comparisonsFor([a, b, c]), guidance)).toEqual({
      references: { name: a.id, dob: b.id },
      assumedFields: [],
    });
  });

  it("flags a field as assumed when nobody agrees on it", () => {
    const a = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const b = doc("NIN", "Aisha Garba", "21/03/2003");
    expect(analyzeReferences([a, b], comparisonsFor([a, b]), guidance)).toEqual({
      references: { name: a.id, dob: a.id },
      assumedFields: ["name", "dob"],
    });
  });

  it("returns null when there are no documents", () => {
    expect(analyzeReferences([], [], guidance)).toBeNull();
  });
});

describe("buildFixPlan — field references", () => {
  it("uses each field's own reference and carries both when a record differs on both", () => {
    const a = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const b = doc("NIN", "Aisha Bello", "21/03/2003");
    const c = doc("BVN", "Aisha Garba", "02/04/2003");
    const refs = { name: a.id, dob: b.id };
    const result = plan([a, b, c], refs);

    expect(result.references).toEqual(refs);
    const step = result.steps.find((st) => st.docId === c.id)!;
    expect(step.reasons).toEqual(["DIFFERENT_SURNAME_OR_GIVEN_NAME", "DOB_DAY_OR_MONTH_DIFFERENT"]);
    expect(step.recordsToCarry).toEqual([a.id, b.id, c.id]);
    // A is the name reference, so its name difference from C is a reason, but its own name is not.
    expect(result.steps.find((st) => st.docId === a.id)?.reasons).toEqual(["DOB_DIGIT_SWAP"]);
    expect(result.steps.find((st) => st.docId === b.id)).toBeUndefined();
  });

  it("never treats a record as differing on the field it defines", () => {
    const a = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const b = doc("NIN", "Aisha Garba", "21/03/2003");
    const result = plan([a, b], { name: a.id, dob: b.id });
    expect(result.steps.map((st) => [st.docId, st.reasons])).toEqual([
      [a.id, ["DOB_DIGIT_SWAP"]],
      [b.id, ["DIFFERENT_SURNAME_OR_GIVEN_NAME"]],
    ]);
    expect(result.steps[0].recordsToCarry).toEqual([b.id, a.id]);
    expect(result.steps[1].recordsToCarry).toEqual([a.id, b.id]);
  });
});

describe("compareDocuments", () => {
  it("compares every pair on name and date, and skips invalid dates", () => {
    const a = doc("BIRTH_CERTIFICATE", "Aisha Bello", "12/03/2003");
    const b = doc("NIN", "Aisha Bello", "12/03/2003");
    const c = doc("BVN", "Aisha Bello", "31/02/2003");
    const rows = compareDocuments([a, b, c], variantsData.groups, titlesData.titles, 2026);
    expect(rows.filter((r) => r.field === "name")).toHaveLength(3);
    expect(rows.filter((r) => r.field === "dob")).toHaveLength(1);
    expect(rows[0]).toMatchObject({ pairId: `${a.id}:${b.id}`, status: "MATCH" });
  });
});
