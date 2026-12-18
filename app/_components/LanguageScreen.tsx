"use client";

import type { Language } from "@/lib/engine/types";
import { getStrings, type Strings } from "@/lib/i18n";
import { Icon, ScreenTitle } from "./ui";

// Every locale with a compiled dictionary is offered. Draft copy stays marked as unreviewed in its file.
export const LANGUAGES: Language[] = ["en", "yo", "ha", "nup", "bba", "bus", "ful"];

export function LanguageScreen({ s, current, onPick }: { s: Strings; current: Language; onPick: (l: Language) => void }) {
  return (
    <main className="flex flex-1 flex-col gap-6 py-6">
      <div className="flex flex-col gap-2">
        {/* Nobody has chosen a language yet, so the question is asked in all seven available languages. */}
        <ScreenTitle>
          {LANGUAGES.map((l) => (
            <span key={l} lang={l} className="block">
              {getStrings(l).language.title}
            </span>
          ))}
        </ScreenTitle>
      </div>
      <ul className="flex flex-col gap-3">
        {LANGUAGES.map((lang) => (
          <li key={lang}>
            <button
              type="button"
              lang={lang}
              onClick={() => onPick(lang)}
              className={`flex min-h-20 w-full items-center justify-between gap-3 rounded-md border bg-surface-container-lowest px-4 py-4 text-left transition-colors duration-[120ms] hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                lang === current ? "border-primary border-2" : "border-outline-variant"
              }`}
            >
              <span className="flex flex-col gap-1">
                <span className="text-headline-md text-on-surface">{s.languages[lang].name}</span>
                <span className="text-body-sm text-on-surface-variant">{s.languages[lang].blurb}</span>
              </span>
              <Icon name="back" className="size-6 rotate-180 text-primary" />
            </button>
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-2 text-body-sm text-on-surface-variant">
        <Icon name="globe" className="size-5 shrink-0" />
        {s.language.hint}
      </p>
    </main>
  );
}
