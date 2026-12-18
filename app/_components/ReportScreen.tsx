"use client";

import { Fragment } from "react";
import type { DocumentEntry } from "@/lib/engine/types";
import type { Strings } from "@/lib/i18n";
import { docLabel, explainPair, formatDob, summarize, worstStatus, type PairRow } from "@/lib/report";
import { Button, Card, Disclaimer, Icon, ScreenTitle, StatusBadge, statusBox, statusIcon } from "./ui";

interface Props {
  s: Strings;
  documents: DocumentEntry[];
  rows: PairRow[];
  onSeePlan: () => void;
  onEdit: () => void;
  onStartOver: () => void;
}

export function ReportScreen({ s, documents, rows, onSeePlan, onEdit, onStartOver }: Props) {
  const counts = summarize(rows);
  const overall = worstStatus(rows.map((r) => r.status));
  const allClear = overall === "MATCH";

  return (
    <main className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-1">
        <ScreenTitle>{s.report.title}</ScreenTitle>
        <p className="text-body-sm text-on-surface-variant">{s.report.compared(rows.length, documents.length)}</p>
      </div>

      <section
        aria-label={allClear ? s.report.allClearTitle : s.report.summary(counts.match, counts.review, counts.mismatch)}
        className={`flex items-start gap-3 rounded-md border border-outline-variant p-4 ${statusBox(overall)}`}
      >
        <Icon name={statusIcon(overall)} className="mt-0.5 size-6 shrink-0" />
        <div className="flex flex-col gap-1">
          <h2 className="text-title-md">
            {allClear ? s.report.allClearTitle : s.report.summary(counts.match, counts.review, counts.mismatch)}
          </h2>
          <p className="text-body-sm text-pretty">{allClear ? s.report.allClearBody(rows.length) : s.report.summaryDetail}</p>
        </div>
      </section>

      <ul className="flex flex-col gap-3" aria-label={s.report.title}>
        {rows.map((row) => (
          <li key={row.pairId}>
            <PairCard s={s} documents={documents} row={row} />
          </li>
        ))}
      </ul>

      {allClear ? (
        <div className="flex flex-col gap-3">
          <Button onClick={onEdit}>{s.report.checkAnotherDeadline}</Button>
          <Button variant="secondary" icon="refresh" onClick={onStartOver}>
            {s.plan.startOver}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button onClick={onSeePlan}>{s.report.seeFixPlan}</Button>
          <Button variant="ghost" onClick={onEdit}>
            {s.report.editDocuments}
          </Button>
        </div>
      )}

      <Disclaimer text={s.disclaimer} />
    </main>
  );
}

function PairCard({ s, documents, row }: { s: Strings; documents: DocumentEntry[]; row: PairRow }) {
  const a = docLabel(row.docA, documents, s);
  const b = docLabel(row.docB, documents, s);
  const nameDiffers = row.name && row.name.status !== "MATCH";
  const dobDiffers = row.dob && row.dob.status !== "MATCH";

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-title-md text-on-surface">
          {a} &amp; {b}
        </h3>
        <StatusBadge status={row.status} label={s.status[row.status]} />
      </div>
      {explainPair(row, s).map((line) => (
        <p key={line} className="text-body-md text-on-surface-variant text-pretty">
          {line}
        </p>
      ))}
      {(nameDiffers || dobDiffers) && (
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded bg-surface-container-low p-3 text-body-sm">
          {(
            [
              [row.docA, a],
              [row.docB, b],
            ] as [DocumentEntry, string][]
          ).map(([doc, label]) => (
            <Fragment key={doc.id}>
              <dt className="text-on-surface-variant">{label}</dt>
              <dd className="break-words text-on-surface tabular-nums">
                {nameDiffers && `“${doc.fullName}”`}
                {nameDiffers && dobDiffers && " · "}
                {dobDiffers && formatDob(doc, s)}
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
    </Card>
  );
}
