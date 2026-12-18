"use client";

import { useId } from "react";
import type { DeadlineReason } from "@/lib/engine/types";
import type { Strings } from "@/lib/i18n";
import { checkDraft, DOC_TYPES, MAX_DOCS, MAX_NAME_LENGTH, MIN_DOCS, newDraft, type DraftDoc } from "@/lib/draft";
import { isValidIsoDate } from "@/lib/report";
import { Button, Card, Icon, inputClass, ScreenTitle } from "./ui";

const DEADLINE_REASONS: DeadlineReason[] = ["NYSC", "SCHOLARSHIP", "PASSPORT", "JOB", "OTHER"];
const digitsOnly = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

interface Props {
  s: Strings;
  drafts: DraftDoc[];
  setDrafts: (d: DraftDoc[]) => void;
  deadlineReason: DeadlineReason | null;
  setDeadlineReason: (r: DeadlineReason | null) => void;
  deadlineDate: string;
  setDeadlineDate: (d: string) => void;
  onCheck: () => void;
}

export function EntryScreen(p: Props) {
  const { s, drafts } = p;
  const checks = drafts.map(checkDraft);
  const readyCount = checks.filter((c) => c.ready).length;
  const firstUnready = checks.findIndex((c) => !c.ready);
  const canCheck = drafts.length >= MIN_DOCS && firstUnready === -1;
  const blocker = canCheck
    ? null
    : readyCount < MIN_DOCS
      ? s.entry.needTwo
      : s.entry.finishDoc(s.entry.documentN(firstUnready + 1));

  const deadlineInvalid = p.deadlineDate !== "" && !isValidIsoDate(p.deadlineDate);

  const update = (id: string, patch: Partial<DraftDoc>) =>
    p.setDrafts(drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <main className="flex flex-col gap-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <ScreenTitle>{s.entry.title}</ScreenTitle>
        <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-label-sm text-on-primary-container tabular-nums">
          {s.entry.count(drafts.length)}
        </span>
      </div>

      {drafts.map((d, index) => (
        <DocumentCard
          key={d.id}
          s={s}
          draft={d}
          index={index}
          check={checks[index]}
          canRemove={drafts.length > MIN_DOCS}
          onChange={(patch) => update(d.id, patch)}
          onRemove={() => p.setDrafts(drafts.filter((x) => x.id !== d.id))}
        />
      ))}

      {drafts.length < MAX_DOCS && (
        <Button variant="secondary" icon="add" onClick={() => p.setDrafts([...drafts, newDraft(drafts)])}>
          {s.entry.addAnother}
        </Button>
      )}

      <details className="group rounded-md border border-outline-variant bg-surface-container-lowest">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-label-lg text-on-surface [&::-webkit-details-marker]:hidden">
          {s.entry.deadlineToggle}
          <Icon name="chevronDown" className="size-6 transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-3 border-t border-outline-variant px-4 py-4">
          <p className="text-body-sm text-on-surface-variant">{s.entry.deadlineHelp}</p>
          <div className="flex flex-wrap gap-2">
            {DEADLINE_REASONS.map((r) => {
              const on = p.deadlineReason === r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => p.setDeadlineReason(on ? null : r)}
                  className={`min-h-11 rounded-full border px-4 text-label-md transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    on
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
                  }`}
                >
                  {s.deadlineReasons[r]}
                </button>
              );
            })}
          </div>
          {p.deadlineReason && (
            <label className="flex flex-col gap-1">
              <span className="text-label-md text-on-surface">{s.entry.deadlineDate}</span>
              <input
                type="date"
                value={p.deadlineDate}
                onChange={(e) => p.setDeadlineDate(e.target.value)}
                autoComplete="off"
                aria-invalid={deadlineInvalid || undefined}
                aria-describedby="deadline-help"
                className={inputClass}
              />
              <span id="deadline-help" className={`text-body-sm ${deadlineInvalid ? "text-error" : "text-on-surface-variant"}`}>
                {deadlineInvalid ? s.entry.invalidDeadline : s.entry.deadlineDateHelp}
              </span>
            </label>
          )}
        </div>
      </details>

      <div className="flex flex-col gap-2 pt-2">
        <Button aria-disabled={!canCheck} aria-describedby={blocker ? "check-blocker" : undefined} onClick={() => canCheck && p.onCheck()}>
          {s.entry.check}
        </Button>
        {blocker && (
          <p id="check-blocker" className="text-center text-body-sm text-on-surface-variant">
            {blocker}
          </p>
        )}
      </div>
    </main>
  );
}

function DocumentCard({
  s,
  draft: d,
  index,
  check,
  canRemove,
  onChange,
  onRemove,
}: {
  s: Strings;
  draft: DraftDoc;
  index: number;
  check: ReturnType<typeof checkDraft>;
  canRemove: boolean;
  onChange: (patch: Partial<DraftDoc>) => void;
  onRemove: () => void;
}) {
  const uid = useId();
  const label = s.entry.documentN(index + 1);
  const nameErrorId = `${uid}-name-error`;
  const dateErrorId = `${uid}-date-error`;
  const nameError = check.nameHasDigits ? s.entry.nameHasDigits : check.nameNoLetters ? s.entry.nameNoLetters : null;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-title-md text-on-surface">{label}</h2>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={s.entry.remove(label)}
            title={s.entry.remove(label)}
            className="inline-flex size-11 items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Icon name="trash" className="size-6" />
          </button>
        )}
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-label-md text-on-surface">{s.entry.docType}</span>
        <select
          value={d.docType}
          onChange={(e) => onChange({ docType: e.target.value as DraftDoc["docType"] })}
          className={inputClass}
        >
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {s.docTypes[t]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-label-md text-on-surface">{s.entry.fullName}</span>
        <input
          type="text"
          value={d.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          placeholder={s.entry.fullNameHint}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          maxLength={MAX_NAME_LENGTH}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? nameErrorId : undefined}
          className={inputClass}
        />
        {nameError && (
          <span id={nameErrorId} className="text-body-sm text-error">
            {nameError}
          </span>
        )}
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-label-md text-on-surface">{s.entry.dob}</legend>
        <div className="grid grid-cols-[1fr_1.6fr_1.3fr] gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-body-sm text-on-surface-variant">{s.entry.day}</span>
            <input
              inputMode="numeric"
              autoComplete="off"
              value={d.day}
              onChange={(e) => onChange({ day: digitsOnly(e.target.value, 2) })}
              placeholder={s.entry.dayPlaceholder}
              aria-invalid={check.dateInvalid || undefined}
              aria-describedby={check.dateInvalid ? dateErrorId : undefined}
              className={`${inputClass} tabular-nums`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-body-sm text-on-surface-variant">{s.entry.month}</span>
            <select
              value={d.month}
              onChange={(e) => onChange({ month: e.target.value })}
              aria-invalid={check.dateInvalid || undefined}
              aria-describedby={check.dateInvalid ? dateErrorId : undefined}
              className={`${inputClass} tabular-nums`}
            >
              <option value="">{s.entry.monthPlaceholder}</option>
              {s.months.map((name, i) => (
                <option key={name} value={String(i + 1)}>
                  {String(i + 1).padStart(2, "0")} · {name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-body-sm text-on-surface-variant">{s.entry.year}</span>
            <input
              inputMode="numeric"
              autoComplete="off"
              value={d.year}
              onChange={(e) => onChange({ year: digitsOnly(e.target.value, 4) })}
              placeholder={s.entry.yearPlaceholder}
              aria-invalid={check.dateInvalid || undefined}
              aria-describedby={check.dateInvalid ? dateErrorId : undefined}
              className={`${inputClass} tabular-nums`}
            />
          </label>
        </div>
        {check.dateInvalid && (
          <span id={dateErrorId} role="alert" className="text-body-sm text-error">
            {s.entry.invalidDate}
          </span>
        )}
      </fieldset>
    </Card>
  );
}
