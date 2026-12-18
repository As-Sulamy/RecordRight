"use client";

import { useState } from "react";
import type { Strings } from "@/lib/i18n";
import { Button, Card, Icon } from "./ui";

export function ConsentScreen({ s, onContinue }: { s: Strings; onContinue: () => void }) {
  const [agreed, setAgreed] = useState(false);

  return (
    <main className="flex flex-1 flex-col gap-6 py-6">
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed */}
        <img src="/icon.svg" alt="" className="size-20" />
        <h1 id="screen-title" tabIndex={-1} className="text-display-lg text-on-surface outline-none text-balance">
          {s.tagline}
        </h1>
        <p className="text-body-lg text-on-surface-variant text-pretty">{s.consent.explainer}</p>
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-title-md text-on-surface">
          <Icon name="shield" className="size-6 text-primary" />
          {s.consent.privacyTitle}
        </h2>
        <ul className="flex flex-col gap-2">
          {s.consent.privacyPoints.map((point) => (
            <li key={point} className="flex items-start gap-2 text-body-md text-on-surface-variant">
              <Icon name="check" className="mt-0.5 size-5 shrink-0 text-primary" />
              {point}
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-auto flex flex-col gap-4">
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="size-6 shrink-0 accent-primary"
          />
          <span className="text-label-lg text-on-surface">{s.consent.agree}</span>
        </label>
        <Button aria-disabled={!agreed} onClick={() => agreed && onContinue()}>
          {s.consent.continue}
        </Button>
      </div>
    </main>
  );
}
