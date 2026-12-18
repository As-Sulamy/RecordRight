// Shared engine types — mirrors BUILD_ARCHITECTURE.md §3.

export type Language = "en" | "yo" | "ha" | "nup" | "bba" | "bus" | "ful";

export type DocumentType =
  | "BIRTH_CERTIFICATE"
  | "SCHOOL_TESTIMONIAL"
  | "WAEC_NECO"
  | "JAMB"
  | "NIN"
  | "BVN"
  | "PASSPORT"
  | "UNIVERSITY_RECORD"
  | "OTHER";

export interface DocumentEntry {
  id: string;
  docType: DocumentType;
  fullName: string;
  dobDay: number;
  dobMonth: number;
  dobYear: number;
}

export type ComparisonStatus = "MATCH" | "REVIEW" | "MISMATCH";

export type ReasonCode =
  | "EXACT_MATCH"
  | "TITLE_IGNORED"
  | "DIACRITIC_IGNORED"
  | "HYPHEN_AS_SPACE"
  | "SPELLING_VARIANT"
  | "NAME_ORDER_DIFFERENT"
  | "EXTRA_OR_MISSING_NAME"
  | "INITIAL_VS_FULL_NAME"
  | "ONE_LETTER_DIFFERENCE"
  | "SPACING_VARIANT"
  | "DIFFERENT_SURNAME_OR_GIVEN_NAME"
  | "DOB_EXACT_MATCH"
  | "DOB_DAY_MONTH_SWAPPED"
  | "DOB_DIGIT_SWAP"
  | "DOB_YEAR_DIFFERENT"
  // Not in BUILD_ARCHITECTURE.md §3: a different day or month that isn't a swap (e.g. 12/03 vs 13/03).
  // Without it, that MISMATCH would have to borrow DOB_YEAR_DIFFERENT and the explanation would be wrong.
  | "DOB_DAY_OR_MONTH_DIFFERENT"
  | "DOB_INVALID";

/** A list of spellings treated as variants of one name, e.g. ["Muhammad", "Mohammed"]. */
export type VariantGroup = string[];

export interface NameComparison {
  status: ComparisonStatus;
  /** The main reason, used to pick the explanation sentence. Always equals reasons[0]. */
  reasonCode: ReasonCode;
  /** Every difference found, most important first (e.g. order + extra name). */
  reasons: ReasonCode[];
}

export type DeadlineReason = "NYSC" | "SCHOLARSHIP" | "PASSPORT" | "JOB" | "OTHER";

/** One field compared between two documents. Language-free: the UI turns reasonCode into a sentence. */
export interface EngineComparison {
  pairId: string; // `${docAId}:${docBId}`
  docAId: string;
  docBId: string;
  field: "name" | "dob";
  status: ComparisonStatus;
  reasonCode: ReasonCode;
}

/** EngineComparison plus the localized one-sentence explanation (added by the UI layer). */
export interface ComparisonResult extends EngineComparison {
  explanation: string;
}

export type FixTier = "LEGAL_FOUNDATION" | "PRIMARY_ANCHOR" | "DOWNSTREAM" | "FINAL_DESTINATION";

export type Field = "name" | "dob";
export interface FieldReferences {
  name: string;
  dob: string;
}
export interface ReferenceAnalysis {
  references: FieldReferences;
  assumedFields: Field[];
}

/** One correction route in data/guidance.json. Every null means "not verified — confirm at the office". */
export interface GuidanceRoute {
  issuingBody: string | null;
  tier: FixTier;
  office: string | null;
  whatToBring: string[];
  fee: string | null;
  timeline: string | null;
  officeNotes: string | null;
  sourceUrl: string | null;
  lastVerifiedOn: string | null;
  verifiedBy: string | null;
  /** Only entries with a non-null source affect ordering. */
  dependsOn: { docType: DocumentType; source: string | null }[];
}

export interface GuidanceData {
  anchorPriority: DocumentType[];
  routes: Record<DocumentType, GuidanceRoute>;
  deadlineRelevance: Record<DeadlineReason, DocumentType[]>;
}

export interface FixStep {
  step: number;
  docId: string;
  docType: DocumentType;
  tier: FixTier;
  /** The worst status between this record and the anchor. */
  status: "REVIEW" | "MISMATCH";
  /** Why this record differs from the anchor (name and/or date reasons). Explains the step. */
  reasons: ReasonCode[];
  /** True when the chosen deadline reason makes this record most urgent. */
  urgent: boolean;
  /** Records in this plan that should be fixed first, per a sourced dependency. */
  afterDocIds: string[];
  /** Records to carry: the anchor and this record (document ids; the UI shows their names). */
  recordsToCarry: string[];
  // Guidance passthrough — null means the UI shows "confirm this at the office".
  issuingBody: string | null;
  office: string | null;
  documentsToCarry: string[];
  feeNote: string | null;
  estimatedTimeline: string | null;
  officeNotes: string | null;
  sourceUrl: string | null;
  lastVerifiedOn: string | null;
}

export interface FixPlan {
  references: FieldReferences;
  assumedFields: Field[];
  steps: FixStep[];
}
