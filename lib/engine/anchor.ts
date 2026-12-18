// Picking a reference per field. Pairwise comparisons cannot tell us which value is correct —
// only which documents agree. So a reference is a starting point the user can change, never a verdict.

import type { DocumentEntry, EngineComparison, Field, GuidanceData, ReferenceAnalysis } from "./types";

const FIELDS: Field[] = ["name", "dob"];

/**
 * Each field gets the document with the most MATCH agreements, tie-broken by anchorPriority
 * then entry order. When nobody agrees on a field, the first priority document is used and
 * that field is flagged as an assumption rather than presented as a consensus.
 */
export function analyzeReferences(
  documents: DocumentEntry[],
  comparisons: EngineComparison[],
  guidance: GuidanceData,
): ReferenceAnalysis | null {
  if (documents.length === 0) return null;

  const rank = (doc: DocumentEntry) => {
    const i = guidance.anchorPriority.indexOf(doc.docType);
    return i === -1 ? guidance.anchorPriority.length : i;
  };
  const ordered = documents
    .map((doc, index) => ({ doc, index }))
    .sort((a, b) => rank(a.doc) - rank(b.doc) || a.index - b.index);

  const references = {} as ReferenceAnalysis["references"];
  const assumedFields: Field[] = [];

  for (const field of FIELDS) {
    const agreements = new Map<string, number>(documents.map((d) => [d.id, 0]));
    for (const c of comparisons) {
      if (c.field !== field || c.status !== "MATCH") continue;
      agreements.set(c.docAId, (agreements.get(c.docAId) ?? 0) + 1);
      agreements.set(c.docBId, (agreements.get(c.docBId) ?? 0) + 1);
    }
    const max = Math.max(...agreements.values());
    if (max === 0) assumedFields.push(field);
    references[field] = ordered.find(({ doc }) => agreements.get(doc.id) === max)!.doc.id;
  }

  return { references, assumedFields };
}
