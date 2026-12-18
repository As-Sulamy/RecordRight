// What the user is typing, before it becomes a DocumentEntry. Lives only in React state.

import { isValidDob } from "@/lib/engine/dob";
import type { DocumentEntry, DocumentType } from "@/lib/engine/types";

export const DOC_TYPES: DocumentType[] = [
  "BIRTH_CERTIFICATE",
  "SCHOOL_TESTIMONIAL",
  "WAEC_NECO",
  "JAMB",
  "NIN",
  "BVN",
  "PASSPORT",
  "UNIVERSITY_RECORD",
  "OTHER",
];

export const MIN_DOCS = 2;
export const MAX_DOCS = 8;

export interface DraftDoc {
  id: string;
  docType: DocumentType;
  fullName: string;
  day: string;
  month: string; // "1".."12" or ""
  year: string;
}

export interface DraftCheck {
  nameEmpty: boolean;
  nameHasDigits: boolean;
  nameNoLetters: boolean;
  dateComplete: boolean;
  dateInvalid: boolean;
  ready: boolean;
}

export const MAX_NAME_LENGTH = 100;

export function checkDraft(d: DraftDoc): DraftCheck {
  const nameEmpty = d.fullName.trim() === "";
  const nameHasDigits = /\d/.test(d.fullName);
  // "...", "-" or only punctuation would pass "not empty" but compare as nothing at all.
  const nameNoLetters = !nameEmpty && !nameHasDigits && !/\p{L}/u.test(d.fullName);
  const dateComplete = d.day !== "" && d.month !== "" && d.year.length === 4;
  const dateInvalid =
    dateComplete && !isValidDob({ day: Number(d.day), month: Number(d.month), year: Number(d.year) });
  return {
    nameEmpty,
    nameHasDigits,
    nameNoLetters,
    dateComplete,
    dateInvalid,
    ready: !nameEmpty && !nameHasDigits && !nameNoLetters && dateComplete && !dateInvalid,
  };
}

export const toEntry = (d: DraftDoc): DocumentEntry => ({
  id: d.id,
  docType: d.docType,
  fullName: d.fullName.trim(),
  dobDay: Number(d.day),
  dobMonth: Number(d.month),
  dobYear: Number(d.year),
});

let counter = 0;
export function newDraft(existing: DraftDoc[]): DraftDoc {
  const used = new Set(existing.map((d) => d.docType));
  return {
    id: `doc-${++counter}`,
    docType: DOC_TYPES.find((t) => !used.has(t)) ?? "OTHER",
    fullName: "",
    day: "",
    month: "",
    year: "",
  };
}
