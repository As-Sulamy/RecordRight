// Fix-plan ordering — BUILD_ARCHITECTURE.md §5, PRD FR-6.
// Pure and deterministic. The order is always a suggestion: the UI must say
// "suggested order — confirm with each office". This module never claims a legal sequence;
// it only follows a dependency when guidance.json gives a source for it.
// Each field is compared against its own reference, so a record with a correct name but
// wrong date never has its correct name treated as a mismatch (or vice versa).

import type {
  DeadlineReason,
  DocumentEntry,
  EngineComparison,
  FixPlan,
  FixStep,
  FixTier,
  GuidanceData,
  ReferenceAnalysis,
  ReasonCode,
} from "./types";

const TIER_RANK: Record<FixTier, number> = {
  LEGAL_FOUNDATION: 0,
  PRIMARY_ANCHOR: 1,
  DOWNSTREAM: 2,
  FINAL_DESTINATION: 3,
};

interface Candidate {
  doc: DocumentEntry;
  inputIndex: number;
  status: "REVIEW" | "MISMATCH";
  reasons: ReasonCode[];
  urgent: boolean;
  effort: number;
  tierRank: number;
  after: Set<string>;
  carryIds: string[];
}

const involves = (c: EngineComparison, refId: string, docId: string) =>
  (c.docAId === refId && c.docBId === docId) || (c.docBId === refId && c.docAId === docId);

/** Rows comparing doc with one field's reference. The reference has no row against itself. */
function rowsAgainst(comparisons: EngineComparison[], field: "name" | "dob", refId: string, doc: DocumentEntry) {
  if (doc.id === refId) return [];
  return comparisons.filter(
    (c) => c.field === field && c.status !== "MATCH" && involves(c, refId, doc.id),
  );
}

export function buildFixPlan(
  documents: DocumentEntry[],
  comparisons: EngineComparison[],
  analysis: ReferenceAnalysis,
  deadlineReason: DeadlineReason | null,
  guidance: GuidanceData,
): FixPlan {
  const { references, assumedFields } = analysis;
  const empty: FixPlan = { references, assumedFields, steps: [] };
  const ids = new Set(documents.map((d) => d.id));
  if (!ids.has(references.name) || !ids.has(references.dob)) return empty;

  const urgentTypes = new Set(deadlineReason ? guidance.deadlineRelevance[deadlineReason] ?? [] : []);

  // 1. Records that differ from either reference, with every reason (name rows before date rows).
  const candidates: Candidate[] = [];
  documents.forEach((doc, inputIndex) => {
    const nameRows = rowsAgainst(comparisons, "name", references.name, doc);
    const dobRows = rowsAgainst(comparisons, "dob", references.dob, doc);
    const rows = [...nameRows, ...dobRows];
    if (rows.length === 0) return;
    const route = guidance.routes[doc.docType];
    const carry = new Set<string>();
    if (nameRows.length > 0) carry.add(references.name);
    if (dobRows.length > 0) carry.add(references.dob);
    carry.add(doc.id);
    candidates.push({
      doc,
      inputIndex,
      status: rows.some((r) => r.status === "MISMATCH") ? "MISMATCH" : "REVIEW",
      reasons: rows.map((r) => r.reasonCode),
      urgent: urgentTypes.has(doc.docType),
      effort: route?.whatToBring.length ?? 0,
      tierRank: TIER_RANK[route?.tier ?? "DOWNSTREAM"],
      after: new Set(),
      carryIds: [...carry],
    });
  });

  // 2. Sourced dependencies between records that are both in the plan.
  for (const c of candidates) {
    const deps = (guidance.routes[c.doc.docType]?.dependsOn ?? []).filter((d) => d.source);
    for (const dep of deps) {
      for (const other of candidates) {
        if (other !== c && other.doc.docType === dep.docType) c.after.add(other.doc.id);
      }
    }
  }

  // 3. Repeatedly take the best record whose prerequisites are already placed:
  //    deadline urgency, then less to bring, then tier, then entry order.
  const better = (x: Candidate, y: Candidate) =>
    Number(y.urgent) - Number(x.urgent) || x.effort - y.effort || x.tierRank - y.tierRank || x.inputIndex - y.inputIndex;

  const placed = new Set<string>();
  const ordered: Candidate[] = [];
  const remaining = [...candidates];
  while (remaining.length > 0) {
    const ready = remaining.filter((c) => [...c.after].every((id) => placed.has(id)));
    // A loop in the data (A after B, B after A) would leave nothing ready: fall back to ignoring it.
    const pool = ready.length > 0 ? ready : remaining;
    const next = pool.reduce((best, c) => (better(c, best) < 0 ? c : best));
    ordered.push(next);
    placed.add(next.doc.id);
    remaining.splice(remaining.indexOf(next), 1);
  }

  const steps: FixStep[] = ordered.map((c, index) => {
    const route = guidance.routes[c.doc.docType];
    return {
      step: index + 1,
      docId: c.doc.id,
      docType: c.doc.docType,
      tier: route?.tier ?? "DOWNSTREAM",
      status: c.status,
      reasons: c.reasons,
      urgent: c.urgent,
      afterDocIds: candidates.filter((o) => c.after.has(o.doc.id)).map((o) => o.doc.id),
      recordsToCarry: c.carryIds,
      issuingBody: route?.issuingBody ?? null,
      office: route?.office ?? null,
      documentsToCarry: route?.whatToBring ?? [],
      feeNote: route?.fee ?? null,
      estimatedTimeline: route?.timeline ?? null,
      officeNotes: route?.officeNotes ?? null,
      sourceUrl: route?.sourceUrl ?? null,
      lastVerifiedOn: route?.lastVerifiedOn ?? null,
    };
  });

  return { references, assumedFields, steps };
}
