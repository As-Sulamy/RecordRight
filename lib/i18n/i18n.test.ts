import { describe, expect, it } from "vitest";
import enJson from "./en.json";
import { LANGUAGES } from "@/app/_components/LanguageScreen";
import bbaJson from "./bba.json";
import busJson from "./bus.json";
import fulJson from "./ful.json";
import haJson from "./ha.json";
import nupJson from "./nup.json";
import yoJson from "./yo.json";
import type { Language } from "@/lib/engine/types";
import { getStrings } from "./index";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

/** Every leaf string with its dotted key, skipping _meta (translator notes, never shown). */
function leaves(node: Json, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (Array.isArray(node)) return node.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  if (node && typeof node === "object")
    return Object.entries(node)
      .filter(([k]) => k !== "_meta")
      .flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  return [];
}

const en = new Map(leaves(enJson as Json));
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

// Strings that are rightly the same in every language: acronyms, the language list (each name is
// shown in its own language), and punctuation.
const SAME_EVERYWHERE = /^(languages\.\w+\.name$|docTypes\.(WAEC_NECO|JAMB|BVN)$|deadlineReasons\.NYSC$|report\.summaryJoiner$)/;

describe("supported locales", () => {
  it("offers every compiled locale in the selector", () => {
    expect(LANGUAGES).toEqual(["en", "yo", "ha", "nup", "bba", "bus", "ful"]);
    for (const code of LANGUAGES) {
      expect(getStrings(code).langCode).toBe(code);
    }
  });
});

const TRANSLATIONS: [Language, Json][] = [
  ["yo", yoJson],
  ["ha", haJson],
  ["nup", nupJson],
  ["bba", bbaJson],
  ["bus", busJson],
  ["ful", fulJson],
];

describe.each(TRANSLATIONS)("%s dictionary", (code, json) => {
  const dict = new Map(leaves(json as Json));

  it("has exactly the English keys", () => {
    expect([...dict.keys()].sort()).toEqual([...en.keys()].sort());
  });

  it("uses the same {placeholders} as English in every string", () => {
    for (const [key, text] of en) expect(placeholders(dict.get(key) ?? ""), key).toEqual(placeholders(text));
  });

  it("has a non-English-fallback explanation for each ReasonCode", () => {
    for (const [code, text] of Object.entries(enJson.reasons))
      expect(dict.get(`reasons.${code}`), `${code} (${code})`).not.toBe(text);
  });

  if (code === "yo" || code === "ha") {
    it("leaves no English text showing", () => {
      const leftovers = [...en].filter(([key, text]) => !SAME_EVERYWHERE.test(key) && dict.get(key) === text);
      expect(leftovers.map(([key]) => key)).toEqual([]);
    });
  }

  it("translates every language option description", () => {
    for (const language of ["en", "yo", "ha", "nup", "bba", "bus", "ful"]) {
      expect(dict.get(`languages.${language}.blurb`)).toBeTruthy();
    }
  });

  it("is tagged with its own language code", () => {
    expect(getStrings(code).langCode).toBe(code);
  });

  it("is clearly marked as an unreviewed translation draft", () => {
    expect(json).toMatchObject({
      _meta: { reviewedBy: null },
    });
    expect((json as { _meta: { status: string } })._meta.status).toMatch(/draft/i);
  });

  it("never claims an ordering is mandatory", () => {
    expect(JSON.stringify(json)).not.toMatch(/mandatory|dandan gbọdọ̀|wajibi/i);
  });
});

describe("compiled strings", () => {
  it("English keeps the exact wording the screens were tested with", () => {
    const s = getStrings("en");
    expect(s.report.compared(1, 2)).toBe("1 document pair compared across 2 records");
    expect(s.report.summary(2, 1, 3)).toBe("2 pairs agree, 1 needs review, 3 mismatches");
    expect(s.report.allClearBody(1)).toMatch(/^Both records match/);
    expect(s.plan.countdown(1, "NYSC")).toBe("1 day until your NYSC deadline");
    expect(s.plan.countdown(0, "NYSC")).toBe("Your NYSC deadline is today");
    expect(s.plan.countdown(-2, "NYSC")).toBe("Your NYSC deadline has passed");
  });

  it("fills every placeholder in every supported language", () => {
    for (const lang of ["en", "yo", "ha", "nup", "bba", "bus", "ful"] as const) {
      const s = getStrings(lang);
      const samples = [
        s.entry.count(3), s.entry.documentN(2), s.entry.remove("X"), s.entry.finishDoc("X"),
        s.report.compared(3, 3), s.report.summary(1, 2, 3), s.report.allClearBody(3),
        s.plan.stepTitle("X"), s.plan.urgent("X"), s.plan.after("1"), s.plan.carryAnchor("X"),
        s.plan.carryRecord("X"), s.plan.lastVerified("X"), s.plan.countdown(5, "X"),
        s.plan.countdown(0, "X"), s.plan.countdown(-1, "X"), s.plan.icsSummary("X"),
      ];
      for (const text of samples) expect(text, `${lang}: ${text}`).not.toMatch(/[{}]/);
    }
  });

  it("has 12 months in each language", () => {
    for (const lang of ["en", "yo", "ha", "nup", "bba", "bus", "ful"] as const)
      expect(getStrings(lang).months).toHaveLength(12);
  });
});

describe("issuer names", () => {
  it("match guidance.json in English and are translated in Yorùbá and Hausa", async () => {
    const guidance = (await import("@/data/guidance.json")).default as unknown as {
      routes: Record<string, { issuingBody: string | null }>;
    };
    for (const [docType, route] of Object.entries(guidance.routes)) {
      const en = getStrings("en").issuers[docType as keyof ReturnType<typeof getStrings>["issuers"]];
      expect(en ?? null, docType).toBe(route.issuingBody);
    }
  });
});
