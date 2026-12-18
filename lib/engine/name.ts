// Name comparison — BUILD_ARCHITECTURE.md §4.1–4.2, PRD FR-2/FR-3.
// Pure and deterministic: no I/O, no network, no randomness. Variant and title lists are passed in.

import type { NameComparison, ReasonCode, VariantGroup } from "./types";

// Hausa (Boko) hooked letters have no Unicode decomposition, so NFD alone won't strip them.
const HOOKED: Record<string, string> = {
  ɓ: "b", Ɓ: "B",
  ɗ: "d", Ɗ: "D",
  ƙ: "k", Ƙ: "K",
  ƴ: "y", Ƴ: "Y",
};
const HOOKED_RE = /[ɓƁɗƊƙƘƴƳ]/g;
const HAS_HOOKED_RE = /[ɓƁɗƊƙƘƴƳ]/; // non-global: .test() on a /g regex is stateful
const COMBINING_RE = /\p{M}/gu;
const APOSTROPHE_RE = /['’‘ʼ`]/g;
const HYPHEN_RE = /[-‐‑‒–—]/;
const SEPARATOR_RE = /[^\p{L}\p{N}]+/gu; // hyphens, dots, commas, slashes, spaces…

/** Lowercase, strip diacritics, drop apostrophes, split on anything that isn't a letter or digit. */
function tokenize(raw: string): string[] {
  return raw
    .replace(HOOKED_RE, (ch) => HOOKED[ch])
    .normalize("NFD")
    .replace(COMBINING_RE, "")
    .toLowerCase()
    .replace(APOSTROPHE_RE, "")
    .split(SEPARATOR_RE)
    .filter(Boolean);
}

interface Analysis {
  tokens: string[];
  strippedTitles: string[];
  hadDiacritic: boolean;
  hadHyphen: boolean;
}

function analyze(raw: string, titles: string[]): Analysis {
  const titleSet = new Set(titles.flatMap(tokenize));
  const all = tokenize(raw);
  let start = 0;
  // Titles are only ignored at the start of a name (PRD §10), e.g. "Alhaji Chief Musa".
  while (start < all.length && titleSet.has(all[start])) start++;
  return {
    tokens: all.slice(start),
    strippedTitles: all.slice(0, start),
    hadDiacritic: HAS_HOOKED_RE.test(raw) || raw.normalize("NFD") !== raw.normalize("NFD").replace(COMBINING_RE, ""),
    hadHyphen: HYPHEN_RE.test(raw),
  };
}

/** The name as the engine compares it: an ordered list of cleaned name parts. */
export function normalizeName(raw: string, titles: string[]): string[] {
  return analyze(raw, titles).tokens;
}

/** True when s and t differ by exactly one inserted, deleted or substituted letter. */
function isOneEdit(s: string, t: string): boolean {
  if (s === t || Math.abs(s.length - t.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < s.length && j < t.length) {
    if (s[i] === t[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (s.length > t.length) i++;
    else if (t.length > s.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (s.length - i) + (t.length - j) === 1;
}

function buildVariantIndex(groups: VariantGroup[]): Map<string, Set<number>> {
  const index = new Map<string, Set<number>>();
  groups.forEach((group, id) => {
    for (const spelling of group) {
      const key = tokenize(spelling).join("");
      if (!key) continue;
      if (!index.has(key)) index.set(key, new Set());
      index.get(key)!.add(id);
    }
  });
  return index;
}

const ONE_LETTER_MIN_LENGTH = 3; // so different initials ("A" vs "B") never count as a one-letter slip

// Order matters: the first reason found is the one the explanation sentence is written for.
const REVIEW_PRIORITY: ReasonCode[] = [
  "NAME_ORDER_DIFFERENT",
  "EXTRA_OR_MISSING_NAME",
  "SPACING_VARIANT",
  "SPELLING_VARIANT",
  "ONE_LETTER_DIFFERENCE",
  "INITIAL_VS_FULL_NAME",
];

const result = (status: NameComparison["status"], reasons: ReasonCode[]): NameComparison => ({
  status,
  reasonCode: reasons[0],
  reasons,
});

export function compareNames(
  nameA: string,
  nameB: string,
  variants: VariantGroup[],
  titles: string[],
): NameComparison {
  const A = analyze(nameA, titles);
  const B = analyze(nameB, titles);
  const a = A.tokens;
  const b = B.tokens;

  if (a.length === 0 || b.length === 0) return result("MISMATCH", ["DIFFERENT_SURNAME_OR_GIVEN_NAME"]);

  // MATCH: identical after normalisation. The reason says what was ignored to get there.
  if (a.join(" ") === b.join(" ")) {
    const plain = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    if (plain(nameA) === plain(nameB)) return result("MATCH", ["EXACT_MATCH"]);
    if (A.strippedTitles.join(" ") !== B.strippedTitles.join(" ")) return result("MATCH", ["TITLE_IGNORED"]);
    if (A.hadDiacritic || B.hadDiacritic) return result("MATCH", ["DIACRITIC_IGNORED"]);
    if (A.hadHyphen || B.hadHyphen) return result("MATCH", ["HYPHEN_AS_SPACE"]);
    return result("MATCH", ["EXACT_MATCH"]);
  }

  // Same letters, only the spaces differ ("Abu Bakar" vs "Abubakar").
  if (a.join("") === b.join("")) return result("REVIEW", ["SPACING_VARIANT"]);

  // Pair up name parts across the two names, strongest kind of match first.
  const matchA: number[] = a.map(() => -1);
  const matchB: number[] = b.map(() => -1);
  const found = new Set<ReasonCode>();
  const link = (i: number, j: number) => {
    matchA[i] = j;
    matchB[j] = i;
  };
  const pairUp = (fits: (x: string, y: string) => boolean, reason: ReasonCode | null) => {
    a.forEach((x, i) => {
      if (matchA[i] !== -1) return;
      const j = b.findIndex((y, k) => matchB[k] === -1 && fits(x, y));
      if (j === -1) return;
      link(i, j);
      if (reason) found.add(reason);
    });
  };

  pairUp((x, y) => x === y, null);

  // Two adjacent parts on one side written as one part on the other.
  const mergeSpacing = (
    from: string[], fromMatch: number[], to: string[], toMatch: number[],
    linkPair: (fromIdx: number, toIdx: number) => void,
  ) => {
    for (let i = 0; i + 1 < from.length; i++) {
      if (fromMatch[i] !== -1 || fromMatch[i + 1] !== -1) continue;
      const j = to.findIndex((y, k) => toMatch[k] === -1 && y === from[i] + from[i + 1]);
      if (j === -1) continue;
      linkPair(i, j);
      linkPair(i + 1, j);
      found.add("SPACING_VARIANT");
    }
  };
  mergeSpacing(a, matchA, b, matchB, (i, j) => { matchA[i] = j; if (matchB[j] === -1) matchB[j] = i; });
  mergeSpacing(b, matchB, a, matchA, (j, i) => { matchB[j] = i; if (matchA[i] === -1) matchA[i] = j; });

  pairUp(
    (x, y) => x.length >= ONE_LETTER_MIN_LENGTH && y.length >= ONE_LETTER_MIN_LENGTH && isOneEdit(x, y),
    "ONE_LETTER_DIFFERENCE",
  );

  const variantIndex = buildVariantIndex(variants);
  pairUp((x, y) => {
    const gx = variantIndex.get(x);
    const gy = variantIndex.get(y);
    return !!gx && !!gy && [...gx].some((id) => gy.has(id));
  }, "SPELLING_VARIANT");

  pairUp(
    (x, y) => (x.length === 1 && y.length > 1 && y.startsWith(x)) || (y.length === 1 && x.length > 1 && x.startsWith(y)),
    "INITIAL_VS_FULL_NAME",
  );

  const unmatchedA = matchA.filter((j) => j === -1).length;
  const unmatchedB = matchB.filter((i) => i === -1).length;

  // A part on each side that doesn't pair with anything = a different name, not a variant.
  if (unmatchedA > 0 && unmatchedB > 0) return result("MISMATCH", ["DIFFERENT_SURNAME_OR_GIVEN_NAME"]);

  if (unmatchedA > 0 || unmatchedB > 0) found.add("EXTRA_OR_MISSING_NAME");

  const order = matchA.filter((j) => j !== -1);
  if (order.some((j, k) => k > 0 && j < order[k - 1])) found.add("NAME_ORDER_DIFFERENT");

  return result("REVIEW", REVIEW_PRIORITY.filter((r) => found.has(r)));
}
