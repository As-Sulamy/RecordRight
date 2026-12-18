"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DeadlineReason, DocumentEntry, Field, FixPlan, FixStep } from "@/lib/engine/types";
import type { Strings } from "@/lib/i18n";
import { buildIcs, daysUntil, docLabel, formatDob, issuerName, reasonsText } from "@/lib/report";
import { Button, Card, Disclaimer, Icon, ScreenTitle } from "./ui";

const noopSubscribe = () => () => {};

interface Props {
  s: Strings;
  documents: DocumentEntry[];
  plan: FixPlan;
  onChangeReference: (field: Field, id: string) => void;
  deadlineReason: DeadlineReason | null;
  deadlineDate: string;
  exportText: string;
  onStartOver: () => void;
}

export function FixPlanScreen(p: Props) {
  const { s, documents, plan } = p;
  const [ticked, setTicked] = useState<Set<string>>(new Set()); // checklist ticks: this screen only
  const label = (id: string) => {
    const doc = documents.find((d) => d.id === id);
    return doc ? docLabel(doc, documents, s) : "";
  };
  const reasonName = p.deadlineReason ? s.deadlineReasons[p.deadlineReason] : "";
  const days = p.deadlineDate ? daysUntil(p.deadlineDate, new Date()) : null;
  const fieldLabel = (field: Field) => (field === "name" ? s.plan.nameReference : s.plan.dateReference);
  const split = plan.references.name !== plan.references.dob;
  const refDoc = (id: string) => documents.find((d) => d.id === id);
  const references: { field: Field; label: string; doc: DocumentEntry }[] = split
    ? (["name", "dob"] as const).flatMap((field) => {
        const doc = refDoc(plan.references[field]);
        return doc ? [{ field, label: fieldLabel(field), doc }] : [];
      })
    : (() => {
        const doc = refDoc(plan.references.name);
        return doc ? [{ field: "name" as Field, label: `${s.plan.nameReference} / ${s.plan.dateReference}`, doc }] : [];
      })();

  const toggle = (key: string) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const pickReference = (field: Field, id: string) => {
    setTicked(new Set());
    p.onChangeReference(field, id);
  };

  return (
    <main className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-1">
        <ScreenTitle>{s.plan.title}</ScreenTitle>
        <p className="text-body-sm text-on-surface-variant">{s.plan.suggestedOrder}</p>
      </div>

      {days !== null && p.deadlineReason && (
        <p className="flex items-center gap-2 rounded-md bg-accent-container px-4 py-3 text-label-md text-on-accent-container">
          <Icon name="calendar" className="size-5 shrink-0" />
          {s.plan.countdown(days, reasonName)}
        </p>
      )}

      {references.length > 0 && (
        <Card className="flex flex-col gap-3 border-primary bg-primary-container">
          <h2 className="flex items-center gap-2 text-title-md text-on-primary-container">
            <Icon name="anchor" className="size-5" />
            {s.plan.anchorTitle}
          </h2>
          <p className="text-body-sm text-on-primary-container">{s.plan.anchorHelp}</p>

          {references.map(({ field, label: refLabel, doc }) => (
            <ReferenceRow
              key={field}
              s={s}
              field={field}
              label={refLabel}
              doc={doc}
              documents={documents}
              labelFor={label}
              onPick={pickReference}
            />
          ))}

          {split && <p className="text-body-sm text-on-primary-container">{s.plan.conflictNotice}</p>}
          {plan.assumedFields.map((field) => {
            const doc = refDoc(plan.references[field]);
            return doc ? (
              <p key={field} className="text-body-sm text-on-primary-container">
                {s.plan.assumedNotice(fieldLabel(field), label(doc.id))}
              </p>
            ) : null;
          })}
        </Card>
      )}

      {plan.steps.length === 0 ? (
        <Card>
          <p className="text-body-md text-on-surface-variant">{s.plan.noSteps}</p>
        </Card>
      ) : (
        <ol className="flex flex-col gap-3">
          {plan.steps.map((step) => (
            <li key={step.docId}>
              <StepCard
                s={s}
                step={step}
                plan={plan}
                label={label}
                reasonName={reasonName}
                ticked={ticked}
                toggle={toggle}
              />
            </li>
          ))}
        </ol>
      )}

      <Disclaimer text={s.disclaimer} />

      <ShareActions
        s={s}
        text={p.exportText}
        deadlineDate={p.deadlineDate}
        reasonName={reasonName}
        onStartOver={p.onStartOver}
      />
    </main>
  );
}

function ReferenceRow({
  s,
  field,
  label: refLabel,
  doc,
  documents,
  labelFor,
  onPick,
}: {
  s: Strings;
  field: Field;
  label: string;
  doc: DocumentEntry;
  documents: DocumentEntry[];
  labelFor: (id: string) => string;
  onPick: (field: Field, id: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <p className="text-label-md text-on-primary-container">{refLabel}</p>
        <button
          type="button"
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
          className="min-h-11 rounded px-3 text-label-md text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {s.plan.change}
        </button>
      </div>
      <p className="text-body-md text-on-primary-container">
        <strong className="font-semibold">{labelFor(doc.id)}</strong> · <span className="tabular-nums">{formatDob(doc, s)}</span>
      </p>
      {picking && (
        <fieldset className="mt-2 flex flex-col gap-2 border-t border-outline-variant pt-3">
          <legend className="mb-2 text-label-md text-on-primary-container">{s.plan.chooseAnchor}</legend>
          {documents.map((d) => (
            <label
              key={d.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded border border-outline-variant bg-surface-container-lowest px-3"
            >
              <input
                type="radio"
                name={`reference-${field}`}
                checked={d.id === doc.id}
                onChange={() => {
                  onPick(field, d.id);
                  setPicking(false);
                }}
                className="size-5 accent-primary"
              />
              <span className="text-body-md text-on-surface">
                {labelFor(d.id)} <span className="tabular-nums text-on-surface-variant">· {formatDob(d, s)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

function StepCard({
  s,
  step,
  plan,
  label,
  reasonName,
  ticked,
  toggle,
}: {
  s: Strings;
  step: FixStep;
  plan: FixPlan;
  label: (id: string) => string;
  reasonName: string;
  ticked: Set<string>;
  toggle: (key: string) => void;
}) {
  const first = step.step === 1;
  const afterSteps = step.afterDocIds
    .map((id) => plan.steps.find((st) => st.docId === id)?.step)
    .filter((n): n is number => n !== undefined);
  const carry = [
    ...step.recordsToCarry.map((id) =>
      id === plan.references.name || id === plan.references.dob ? s.plan.carryAnchor(label(id)) : s.plan.carryRecord(label(id)),
    ),
    ...step.documentsToCarry,
  ];
  const where = [issuerName(step, s), step.office].filter(Boolean).join(" — ");
  const fee = [step.feeNote, step.estimatedTimeline].filter(Boolean).join(" · ");

  return (
    <article
      className={`flex flex-col gap-3 rounded-md bg-surface-container-lowest p-4 ${
        first ? "border-2 border-primary shadow-sm" : "border border-outline-variant"
      }`}
    >
      <header className="flex items-start gap-3">
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums ${
            first ? "size-10 bg-primary text-headline-md text-on-primary" : "size-8 bg-surface-container text-title-md text-on-surface"
          }`}
          aria-hidden="true"
        >
          {step.step}
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 className={first ? "text-headline-md text-on-surface" : "text-title-md text-on-surface"}>
            <span className="sr-only">{step.step}. </span>
            {s.plan.stepTitle(label(step.docId))}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-label-sm text-on-surface-variant">
              {s.plan.tiers[step.tier]}
            </span>
            {step.urgent && (
              <span className="rounded-full bg-accent-container px-2.5 py-0.5 text-label-sm text-on-accent-container">
                {s.plan.urgent(reasonName)}
              </span>
            )}
          </div>
        </div>
      </header>

      <p className="text-body-md text-on-surface-variant">
        <span className="text-label-md text-on-surface">{s.plan.why}: </span>
        {reasonsText(step.reasons, s)}
      </p>
      {afterSteps.length > 0 && <p className="text-body-sm text-on-surface-variant">{s.plan.after(afterSteps.join(", "))}</p>}

      <div className="flex flex-col gap-1">
        <h3 className="text-label-md text-on-surface">{s.plan.whereToGo}</h3>
        {where && <p className="text-body-md text-on-surface">{where}</p>}
        {!step.office && <p className="text-body-sm text-on-surface-variant">{s.plan.confirmOffice}</p>}
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-label-md text-on-surface">{s.plan.documentsToCarry}</legend>
        {carry.map((item) => {
          const key = `${step.docId}:${item}`;
          return (
            <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={ticked.has(key)} onChange={() => toggle(key)} className="size-5 shrink-0 accent-primary" />
              <span className={`text-body-md ${ticked.has(key) ? "text-on-surface-variant line-through" : "text-on-surface"}`}>{item}</span>
            </label>
          );
        })}
        {step.documentsToCarry.length === 0 && <p className="text-body-sm text-on-surface-variant">{s.plan.confirmList}</p>}
      </fieldset>

      <div className="flex flex-col gap-1">
        <h3 className="text-label-md text-on-surface">{s.plan.feeTimeline}</h3>
        <p className={fee ? "text-body-md text-on-surface" : "text-body-sm text-on-surface-variant"}>{fee || s.plan.confirmFee}</p>
      </div>

      {step.lastVerifiedOn && <p className="text-label-sm text-primary">{s.plan.lastVerified(step.lastVerifiedOn)}</p>}
    </article>
  );
}

function ShareActions({
  s,
  text,
  deadlineDate,
  reasonName,
  onStartOver,
}: {
  s: Strings;
  text: string;
  deadlineDate: string;
  reasonName: string;
  onStartOver: () => void;
}) {
  const [toast, setToast] = useState(false);
  const [fallback, setFallback] = useState(false);
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const fallbackRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!fallback) return;
    fallbackRef.current?.scrollIntoView({ block: "center" });
    fallbackRef.current?.select();
  }, [fallback]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      setToast(true);
      setFallback(false);
    } catch {
      setFallback(true);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: s.plan.textHeader, text });
    } catch {
      // User closed the share sheet — nothing to do.
    }
  };

  const downloadIcs = () => {
    const ics = buildIcs({
      isoDate: deadlineDate,
      summary: s.plan.icsSummary(reasonName),
      description: s.plan.icsDescription,
      uid: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      now: new Date(),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "recordright-deadline.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex flex-col gap-3 print:hidden">
      <Button icon="copy" onClick={copy}>
        {s.plan.copy}
      </Button>
      {fallback && (
        <label className="flex flex-col gap-2">
          <span className="text-body-sm text-on-surface-variant">{s.plan.copyFallback}</span>
          <textarea
            ref={fallbackRef}
            readOnly
            value={text}
            rows={8}
            className="w-full rounded border border-outline bg-surface-container-lowest p-3 font-mono text-body-sm text-on-surface"
          />
        </label>
      )}
      {canShare && (
        <Button variant="secondary" icon="share" onClick={share}>
          {s.plan.share}
        </Button>
      )}
      <Button variant="secondary" icon="print" onClick={() => window.print()}>
        {s.plan.print}
      </Button>
      {deadlineDate && reasonName && (
        <Button variant="secondary" icon="calendar" onClick={downloadIcs}>
          {s.plan.addToCalendar}
        </Button>
      )}
      <Button variant="ghost" icon="refresh" onClick={onStartOver}>
        {s.plan.startOver}
      </Button>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-4">
        {toast && (
          <p className="flex items-center gap-2 rounded-full bg-on-surface px-4 py-2 text-label-md text-surface shadow-lg">
            <Icon name="check" className="size-5" />
            {s.plan.copied}
          </p>
        )}
      </div>
    </div>
  );
}
