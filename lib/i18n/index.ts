import type { Language } from "@/lib/engine/types";
import { compile, en, type Dictionary, type Strings } from "./en";
import bbaJson from "./bba.json";
import busJson from "./bus.json";
import fulJson from "./ful.json";
import haJson from "./ha.json";
import nupJson from "./nup.json";
import yoJson from "./yo.json";

// Assigning to Dictionary makes the type-checker reject a translation with a missing key.
const yo: Dictionary = yoJson;
const ha: Dictionary = haJson;
const nup: Dictionary = nupJson;
const bba: Dictionary = bbaJson;
const bus: Dictionary = busJson;
const ful: Dictionary = fulJson;

const dictionaries: Record<Language, Strings> = {
  en,
  yo: compile(yo),
  ha: compile(ha),
  nup: compile(nup),
  bba: compile(bba),
  bus: compile(bus),
  ful: compile(ful),
};

export const getStrings = (lang: Language): Strings => dictionaries[lang];
export type { Strings };
