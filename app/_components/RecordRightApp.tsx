"use client";

// The whole flow lives in one component's React state: nothing is written to localStorage,
// sessionStorage, cookies or the URL. The only network request is one anonymous analytics event
// per report (counts and reason codes only; see lib/analytics/event.ts), sent and forgotten.

import { useEffect, useMemo, useRef, useState } from "react";
import guidanceJson from "@/data/guidance.json";
import titlesData from "@/data/titles.json";
import variantsData from "@/data/variants.json";
import { analyzeReferences } from "@/lib/engine/anchor";
import { compareDocuments } from "@/lib/engine/compare";
import { buildFixPlan } from "@/lib/engine/fixplan";
import type { DeadlineReason, DocumentEntry, Field, GuidanceData, Language } from "@/lib/engine/types";
import { getStrings, type Strings } from "@/lib/i18n";
import { buildAnalyticsEvent, sendAnalyticsEvent, toPairOutcomes } from "@/lib/analytics/event";
import { groupPairs, isValidIsoDate, reportToText } from "@/lib/report";
import { ConsentScreen } from "./ConsentScreen";
import { LandingScreen } from "./LandingScreen";
import { newDraft, toEntry, type DraftDoc } from "@/lib/draft";
import { EntryScreen } from "./EntryScreen";
import { FixPlanScreen } from "./FixPlanScreen";
import { LANGUAGES, LanguageScreen } from "./LanguageScreen";
import { ReportScreen } from "./ReportScreen";
import { IconButton } from "./ui";

const guidance = guidanceJson as unknown as GuidanceData;
const CHECKING_MS = 600; // long enough to avoid a jarring flash, short enough to feel instant

type Screen = "landing" | "consent" | "language" | "entry" | "checking" | "report" | "plan";

const freshDrafts = () => [newDraft([])];

export default function RecordRightApp() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [lang, setLang] = useState<Language>("en");
  const [drafts, setDrafts] = useState<DraftDoc[]>(freshDrafts);
  const [deadlineReason, setDeadlineReason] = useState<DeadlineReason | null>(null);
  const [deadlineDate, setDeadlineDate] = useState("");
  const [checked, setChecked] = useState<DocumentEntry[]>([]);
  const [referenceChoice, setReferenceChoice] = useState<Partial<Record<Field, string>>>({});
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [langMenu, setLangMenu] = useState(false);
  const firstRender = useRef(true);
  const s = getStrings(lang);

  // Engine results are recomputed from the snapshot taken when Check was tapped.
  const comparisons = useMemo(() => compareDocuments(checked, variantsData.groups, titlesData.titles), [checked]);
  const rows = useMemo(() => groupPairs(checked, comparisons), [checked, comparisons]);
  // A user's pick wins over the inferred reference; stale picks (after editing documents) are ignored.
  const analysis = useMemo(() => {
    const base = analyzeReferences(checked, comparisons, guidance);
    if (!base) return null;
    const pick = (field: Field) => {
      const chosen = referenceChoice[field];
      return chosen && checked.some((d) => d.id === chosen) ? chosen : base.references[field];
    };
    const references = { name: pick("name"), dob: pick("dob") };
    const assumedFields = (["name", "dob"] as const).filter(
      (field) => references[field] === base.references[field] && base.assumedFields.includes(field),
    );
    return { references, assumedFields };
  }, [checked, comparisons, referenceChoice]);
  const plan = useMemo(
    () => (analysis ? buildFixPlan(checked, comparisons, analysis, deadlineReason, guidance) : null),
    [checked, comparisons, analysis, deadlineReason],
  );
  const exportText = useMemo(() => reportToText(checked, rows, plan, s), [checked, rows, plan, s]);

  // Move focus to each new screen's heading so screen readers announce it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById("screen-title")?.focus();
  }, [screen]);

  useEffect(() => {
    if (screen !== "checking") return;
    const t = setTimeout(() => setScreen("report"), CHECKING_MS);
    return () => clearTimeout(t);
  }, [screen]);

  const runCheck = () => {
    const entries = drafts.map(toEntry);
    setChecked(entries);
    setScreen("checking");
    // Reduced to per-pair statuses and reason codes before the event is built: no name, date or
    // document ID is passed on. Not awaited, and failures are swallowed inside sendAnalyticsEvent.
    const outcomes = toPairOutcomes(compareDocuments(entries, variantsData.groups, titlesData.titles));
    sendAnalyticsEvent(buildAnalyticsEvent(outcomes, lang, deadlineReason, new Date()));
  };

  const startOver = () => {
    setDrafts(freshDrafts());
    setDeadlineReason(null);
    setDeadlineDate("");
    setChecked([]);
    setReferenceChoice({});
    setConfirmingReset(false);
    setLangMenu(false);
    setScreen("landing");
  };

  const askStartOver = () => {
    setConfirmingReset(true);
    setLangMenu(false);
    window.scrollTo(0, 0);
  };

  const back =
    screen === "landing"
      ? null
      : screen === "consent"
        ? () => setScreen("landing")
        : screen === "language"
          ? () => setScreen("consent")
        : screen === "report"
          ? () => setScreen("entry")
          : screen === "plan"
            ? () => setScreen("report")
            : null;

  return (
    // lang follows the dictionary actually shown, so a screen reader never reads English in a Yorùbá voice.
    <div lang={s.langCode} className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4">
      {screen !== "landing" && (
        <Header
          s={s}
          lang={lang}
          showControls={screen !== "language" && screen !== "consent"}
          onBack={back}
          langMenu={langMenu}
          setLangMenu={(open) => {
            setLangMenu(open);
            if (open) setConfirmingReset(false);
          }}
          onPickLang={(l) => {
            setLang(l);
            setLangMenu(false);
          }}
          onStartOver={askStartOver}
        />
      )}

      {confirmingReset && (
        <div
          role="alertdialog"
          aria-labelledby="reset-prompt"
          className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-outline-variant bg-surface-container-low p-3 print:hidden"
        >
          <p id="reset-prompt" className="text-label-md text-on-surface">
            {s.header.startOverPrompt}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmingReset(false)}
              className="min-h-11 rounded border border-outline-variant bg-surface-container-lowest px-4 text-label-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {s.header.keep}
            </button>
            <button
              type="button"
              onClick={startOver}
              className="min-h-11 rounded bg-error px-4 text-label-md text-on-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-2"
            >
              {s.header.clear}
            </button>
          </div>
        </div>
      )}

      {screen === "language" && (
        <LanguageScreen
          s={s}
          current={lang}
          onPick={(l) => {
            setLang(l);
            setScreen("entry");
          }}
        />
      )}
      {screen === "landing" && <LandingScreen s={s} onStart={() => setScreen("consent")} />}
      {screen === "consent" && <ConsentScreen s={s} onContinue={() => setScreen("language")} />}
      {screen === "entry" && (
        <EntryScreen
          s={s}
          drafts={drafts}
          setDrafts={setDrafts}
          deadlineReason={deadlineReason}
          setDeadlineReason={(r) => {
            setDeadlineReason(r);
            if (!r) setDeadlineDate("");
          }}
          deadlineDate={deadlineDate}
          setDeadlineDate={setDeadlineDate}
          onCheck={runCheck}
        />
      )}
      {screen === "checking" && (
        <main className="flex flex-1 flex-col items-center justify-center gap-4 py-16" aria-busy="true">
          <span
            className="size-10 animate-spin rounded-full border-4 border-primary-container border-t-primary motion-reduce:animate-none"
            aria-hidden="true"
          />
          <h1 id="screen-title" tabIndex={-1} role="status" className="text-title-md text-on-surface outline-none">
            {s.checking}
          </h1>
        </main>
      )}
      {screen === "report" && (
        <ReportScreen
          s={s}
          documents={checked}
          rows={rows}
          onSeePlan={() => setScreen("plan")}
          onEdit={() => setScreen("entry")}
          onStartOver={askStartOver}
        />
      )}
      {screen === "plan" && plan && (
        <FixPlanScreen
          s={s}
          documents={checked}
          plan={plan}
          onChangeReference={(field, id) => setReferenceChoice((prev) => ({ ...prev, [field]: id }))}
          deadlineReason={deadlineReason}
          deadlineDate={isValidIsoDate(deadlineDate) ? deadlineDate : ""}
          exportText={exportText}
          onStartOver={askStartOver}
        />
      )}
    </div>
  );
}

function Header({
  s,
  lang,
  showControls,
  onBack,
  langMenu,
  setLangMenu,
  onPickLang,
  onStartOver,
}: {
  s: Strings;
  lang: Language;
  showControls: boolean;
  onBack: (() => void) | null;
  langMenu: boolean;
  setLangMenu: (open: boolean) => void;
  onPickLang: (l: Language) => void;
  onStartOver: () => void;
}) {
  return (
    <header className="relative flex items-center justify-between gap-2 py-4 print:hidden">
      <div className="flex items-center gap-2">
        {onBack && <IconButton icon="back" label={s.header.back} onClick={onBack} />}
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
        <img src="/icon.svg" alt="" className="size-8" />
        <span className="text-title-md text-on-surface">
          Record<span className="text-accent">Right</span>
        </span>
      </div>
      {showControls && (
        <div className="flex items-center gap-2">
          <IconButton
            icon="globe"
            label={s.header.changeLanguage}
            aria-expanded={langMenu}
            onClick={() => setLangMenu(!langMenu)}
          />
          <IconButton icon="refresh" label={s.header.startOver} onClick={onStartOver} />
        </div>
      )}
      {langMenu && (
        <ul className="absolute right-0 top-full z-10 flex w-56 flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest shadow-lg">
          {LANGUAGES.map((l) => (
            <li key={l}>
              <button
                type="button"
                lang={l}
                aria-current={l === lang}
                onClick={() => onPickLang(l)}
                className={`flex min-h-12 w-full items-center px-4 text-left text-label-lg hover:bg-surface-container-low focus-visible:bg-surface-container-low focus-visible:outline-none ${
                  l === lang ? "text-primary" : "text-on-surface"
                }`}
              >
                {s.languages[l].name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
