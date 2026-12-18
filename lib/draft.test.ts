import { describe, expect, it } from "vitest";
import { checkDraft, newDraft, type DraftDoc } from "./draft";

const draft = (patch: Partial<DraftDoc>): DraftDoc => ({
  ...newDraft([]),
  fullName: "Aisha Bello",
  day: "12",
  month: "3",
  year: "2003",
  ...patch,
});

describe("checkDraft — what keeps Check disabled", () => {
  it("a full name and a real date is ready", () => {
    expect(checkDraft(draft({})).ready).toBe(true);
  });

  it("blocks an empty name", () => {
    expect(checkDraft(draft({ fullName: "   " }))).toMatchObject({ nameEmpty: true, ready: false });
  });

  it("blocks digits in a name, so an ID number can't be typed there", () => {
    expect(checkDraft(draft({ fullName: "12345678901" }))).toMatchObject({ nameHasDigits: true, ready: false });
  });

  it("blocks a name with no letters at all", () => {
    for (const fullName of ["...", "-", "'", "–"]) {
      expect(checkDraft(draft({ fullName }))).toMatchObject({ nameNoLetters: true, ready: false });
    }
  });

  it("accepts names in Yorùbá and Hausa letters", () => {
    expect(checkDraft(draft({ fullName: "Ọlaitan Ɗanjuma" })).ready).toBe(true);
  });

  it("waits for a 4-digit year before calling a date invalid", () => {
    expect(checkDraft(draft({ year: "200" }))).toMatchObject({ dateComplete: false, dateInvalid: false, ready: false });
  });

  it("flags an impossible date", () => {
    expect(checkDraft(draft({ day: "31", month: "2" }))).toMatchObject({ dateInvalid: true, ready: false });
  });
});
