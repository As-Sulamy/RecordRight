"use client";

import type { Strings } from "@/lib/i18n";
import { Button, Card } from "./ui";

export function LandingScreen({ s, onStart }: { s: Strings; onStart: () => void }) {
  return (
    <main className="flex flex-1 flex-col gap-8 py-4">
      <header className="flex items-center justify-between gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- static bundled lockup */}
        <img src="/lockup.svg" alt="RecordRight" className="h-10 w-auto" />
        <button
          type="button"
          onClick={onStart}
          className="min-h-11 rounded border border-outline-variant bg-surface-container-lowest px-4 text-label-md text-primary transition-colors duration-[120ms] hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {s.landing.startCheck}
        </button>
      </header>

      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h1 id="screen-title" tabIndex={-1} className="text-display-lg text-balance text-on-surface outline-none">
            {s.landing.title}
          </h1>
          <p className="text-body-lg text-pretty text-on-surface-variant">{s.landing.description}</p>
        </div>

        <div className="flex flex-col gap-3">
          <Button icon="arrowForward" onClick={onStart}>
            {s.landing.startCheck}
          </Button>
          <p className="text-center text-body-sm text-pretty text-on-surface-variant">{s.landing.freeOffline}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="how-it-works-heading">
        <h2 id="how-it-works-heading" className="text-headline-md text-on-surface">
          {s.landing.howItWorks}
        </h2>
        <ol className="flex flex-col gap-3">
          {[
            [s.landing.step1Title, s.landing.step1Body],
            [s.landing.step2Title, s.landing.step2Body],
            [s.landing.step3Title, s.landing.step3Body],
          ].map(([title, body], index) => (
            <li key={title}>
              <Card className="flex items-start gap-3 p-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-label-sm tabular-nums text-on-primary">
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-title-md text-on-surface">{title}</h3>
                  <p className="text-body-sm text-pretty text-on-surface-variant">{body}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="supported-docs-heading">
        <h2 id="supported-docs-heading" className="text-headline-md text-on-surface">
          {s.landing.documentsTitle}
        </h2>
        <div className="flex flex-wrap gap-2">
          {[
            s.docTypes.BIRTH_CERTIFICATE,
            s.docTypes.SCHOOL_TESTIMONIAL,
            s.docTypes.WAEC_NECO,
            s.docTypes.JAMB,
            s.docTypes.NIN,
            s.docTypes.BVN,
            s.docTypes.PASSPORT,
            s.docTypes.UNIVERSITY_RECORD,
          ].map((documentName) => (
            <span
              key={documentName}
              className="rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-1 text-label-md text-on-surface"
            >
              {documentName}
            </span>
          ))}
        </div>
      </section>

      <Card className="flex flex-col gap-2 border-outline-variant bg-surface-container-low">
        <div className="flex items-center gap-2 text-primary">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="currentColor">
            <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
          </svg>
          <h2 className="text-title-md text-on-surface">{s.landing.privateTitle}</h2>
        </div>
        <p className="text-body-md text-pretty text-on-surface-variant">{s.landing.privateBody}</p>
      </Card>

      <div className="flex flex-col gap-4 pb-2">
        <Button onClick={onStart}>{s.landing.startCheck}</Button>
        <footer>
          <p className="text-center text-body-sm text-pretty text-on-surface-variant">{s.landing.disclaimer}</p>
        </footer>
      </div>
    </main>
  );
}
