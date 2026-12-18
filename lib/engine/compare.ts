// Runs the name and date engines over every pair of documents.

import { compareDob } from "./dob";
import { compareNames } from "./name";
import type { DocumentEntry, EngineComparison, VariantGroup } from "./types";

/**
 * Every pair (in entry order), name row then date row.
 * A pair where either date is invalid gets no date row — the entry screen blocks
 * Check until all dates are valid, so this only guards against misuse.
 */
export function compareDocuments(
  documents: DocumentEntry[],
  variants: VariantGroup[],
  titles: string[],
  maxYear?: number,
): EngineComparison[] {
  const rows: EngineComparison[] = [];
  for (let i = 0; i < documents.length; i++) {
    for (let j = i + 1; j < documents.length; j++) {
      const a = documents[i];
      const b = documents[j];
      const pair = { pairId: `${a.id}:${b.id}`, docAId: a.id, docBId: b.id };

      const name = compareNames(a.fullName, b.fullName, variants, titles);
      rows.push({ ...pair, field: "name", status: name.status, reasonCode: name.reasonCode });

      const dob = compareDob(
        { day: a.dobDay, month: a.dobMonth, year: a.dobYear },
        { day: b.dobDay, month: b.dobMonth, year: b.dobYear },
        maxYear,
      );
      if (dob.status !== "INVALID") rows.push({ ...pair, field: "dob", status: dob.status, reasonCode: dob.reasonCode });
    }
  }
  return rows;
}
