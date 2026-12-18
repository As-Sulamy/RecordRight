import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import titlesData from "@/data/titles.json";
import variantsData from "@/data/variants.json";
import { POST } from "@/app/api/v1/analytics/event/route";
import { GET } from "@/app/api/v1/health/route";
import { compareDocuments } from "@/lib/engine/compare";
import type { DocumentEntry } from "@/lib/engine/types";
import { buildAnalyticsEvent, sendAnalyticsEvent, toPairOutcomes } from "./event";
import { validateAnalyticsEvent } from "./schema";
import { getTotals, resetTotals } from "./store";

// Fictional people only.
const DOCS: DocumentEntry[] = [
  { id: "doc-1", docType: "BIRTH_CERTIFICATE", fullName: "Aisha Bello", dobDay: 12, dobMonth: 3, dobYear: 2003 },
  { id: "doc-2", docType: "WAEC_NECO", fullName: "Aishat Bello", dobDay: 3, dobMonth: 12, dobYear: 2003 },
  { id: "doc-3", docType: "NIN", fullName: "Aisha Bello", dobDay: 12, dobMonth: 3, dobYear: 2004 },
];
const NOW = new Date("2026-12-17T10:15:00.000Z");
const event = () =>
  buildAnalyticsEvent(toPairOutcomes(compareDocuments(DOCS, variantsData.groups, titlesData.titles)), "yo", "NYSC", NOW);

const post = (body: unknown, contentType = "application/json") =>
  POST(
    new Request("http://localhost/api/v1/analytics/event", {
      method: "POST",
      headers: { "content-type": contentType },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("the event built from a real report", () => {
  it("has exactly the contract's fields", () => {
    expect(Object.keys(event()).sort()).toEqual(
      ["deadlineReason", "language", "mismatchReasonCodes", "statusCounts", "timestamp"].sort(),
    );
    expect(event()).toEqual({
      timestamp: "2026-12-17T10:15:00.000Z",
      language: "yo",
      // 1–2: one letter + day/month swap → REVIEW; 1–3 and 2–3: different birth year → MISMATCH.
      statusCounts: { match: 0, review: 1, mismatch: 2 },
      mismatchReasonCodes: ["DOB_DAY_MONTH_SWAPPED", "DOB_YEAR_DIFFERENT", "ONE_LETTER_DIFFERENCE"],
      deadlineReason: "NYSC",
    });
  });

  it("contains no name, name part, date, year or document ID anywhere in the JSON", () => {
    const json = JSON.stringify(event());
    for (const secret of ["Aisha", "Aishat", "Bello", "doc-1", "doc-2", "doc-3", "2003", "2004", "pair"])
      expect(json).not.toContain(secret);
  });

  it("per-pair outcomes carry only a status and reason codes", () => {
    for (const o of toPairOutcomes(compareDocuments(DOCS, variantsData.groups, titlesData.titles)))
      expect(Object.keys(o).sort()).toEqual(["reasonCodes", "status"]);
  });

  it("passes the server's own validator", () => {
    expect(validateAnalyticsEvent(JSON.parse(JSON.stringify(event()))).ok).toBe(true);
  });

  it.each(["en", "yo", "ha", "nup", "bba", "bus", "ful"] as const)("accepts the %s language code", (language) => {
    expect(validateAnalyticsEvent({ ...event(), language }).ok).toBe(true);
  });
});

describe("the event builder cannot reach personal data", () => {
  it("its parameters are outcomes, language, deadline reason and a clock — nothing else", () => {
    const src = readFileSync("lib/analytics/event.ts", "utf8");
    const signature = /export function buildAnalyticsEvent\(([\s\S]*?)\): AnalyticsEvent/.exec(src)?.[1] ?? "";
    expect(signature.replace(/\s+/g, " ").trim()).toBe(
      "outcomes: readonly PairOutcome[], language: Language, deadlineReason: DeadlineReason | null, now: Date,",
    );
    expect(src).not.toMatch(/DocumentEntry|fullName|dobDay|dobMonth|dobYear/);
  });
});

describe("validateAnalyticsEvent rejects anything off the allow-list", () => {
  const good = () => JSON.parse(JSON.stringify(event()));
  const cases: [string, (e: Record<string, unknown>) => unknown][] = [
    ["an extra top-level field", (e) => ({ ...e, fullName: "Aisha Bello" })],
    ["a document ID field", (e) => ({ ...e, docId: "doc-1" })],
    ["a session ID", (e) => ({ ...e, sessionId: "abc" })],
    ["an extra key in statusCounts", (e) => ({ ...e, statusCounts: { ...(e.statusCounts as object), dob: "2003-03-12" } })],
    ["a missing statusCounts key", (e) => ({ ...e, statusCounts: { match: 1, review: 1 } })],
    ["a name smuggled into reason codes", (e) => ({ ...e, mismatchReasonCodes: ["Aisha Bello"] })],
    ["a repeated reason code", (e) => ({ ...e, mismatchReasonCodes: ["DOB_DIGIT_SWAP", "DOB_DIGIT_SWAP"] })],
    ["a date as the deadline reason", (e) => ({ ...e, deadlineReason: "2027-01-20" })],
    ["an unknown language", (e) => ({ ...e, language: "fr" })],
    ["a non-ISO timestamp", (e) => ({ ...e, timestamp: "17/12/2026" })],
    ["a fractional count", (e) => ({ ...e, statusCounts: { match: 0.5, review: 1, mismatch: 1 } })],
    ["more pairs than 8 documents allow", (e) => ({ ...e, statusCounts: { match: 29, review: 0, mismatch: 0 } })],
    ["zero pairs", (e) => ({ ...e, statusCounts: { match: 0, review: 0, mismatch: 0 } })],
    ["a missing required field", (e) => ({ ...e, timestamp: undefined })],
    ["an array body", () => []],
    ["null", () => null],
  ];
  it.each(cases)("rejects %s", (_label, mutate) => {
    expect(validateAnalyticsEvent(mutate(good())).ok).toBe(false);
  });

  it("accepts a missing or null deadlineReason", () => {
    const withoutDeadline = good();
    delete withoutDeadline.deadlineReason;
    expect(validateAnalyticsEvent(withoutDeadline).ok).toBe(true);
    expect(validateAnalyticsEvent({ ...good(), deadlineReason: null }).ok).toBe(true);
  });

  it("never echoes a rejected value in its error message", () => {
    const result = validateAnalyticsEvent({ ...good(), language: "Aisha Bello 12/03/2003" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toMatch(/Aisha|Bello|2003/);
  });
});

describe("POST /api/v1/analytics/event", () => {
  beforeEach(() => {
    resetTotals();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("accepts a valid event with 202 and only keeps totals", async () => {
    const res = await post(event());
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ accepted: true });
    const totals = getTotals();
    expect(totals.events).toBe(1);
    expect(totals.byDay).toEqual({ "2026-12-17": 1 });
    expect(JSON.stringify(totals)).not.toContain("10:15"); // the exact time is not kept
  });

  it("rejects an unknown field with 400 and records nothing", async () => {
    const res = await post({ ...event(), fullName: "Aisha Bello" });
    expect(res.status).toBe(400);
    expect(getTotals().events).toBe(0);
    const logged = vi.mocked(console.warn).mock.calls.flat().join(" ");
    expect(logged).not.toContain("Aisha");
  });

  it("rejects bad JSON, the wrong content type and oversized bodies", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect((await post(event(), "text/plain")).status).toBe(400);
    expect((await post(JSON.stringify({ ...event(), pad: "x".repeat(5000) }))).status).toBe(400);
    expect(getTotals().events).toBe(0);
  });
});

describe("GET /api/v1/health", () => {
  it("reports ok", async () => {
    expect(await (await GET()).json()).toEqual({ status: "ok", version: "1.0.0" });
  });
});

describe("sendAnalyticsEvent never affects the app", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("does not throw when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    expect(() => sendAnalyticsEvent(event())).not.toThrow();
    await new Promise((r) => setTimeout(r, 0)); // let the rejection settle: no unhandled error
  });

  it("does not throw when fetch itself throws", () => {
    vi.stubGlobal("fetch", vi.fn(() => {
      throw new Error("blocked");
    }));
    expect(() => sendAnalyticsEvent(event())).not.toThrow();
  });

  it("sends no cookies or referrer", () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 202 })));
    vi.stubGlobal("fetch", fetchMock);
    sendAnalyticsEvent(event());
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true });
  });
});
