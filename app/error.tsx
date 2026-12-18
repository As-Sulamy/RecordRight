"use client"; // Error boundaries must be Client Components

// If anything in the flow throws while rendering, show a calm screen instead of a blank page.
// Deliberately does not log the error: the app has no error-reporting service, and an error
// object should never be a route for entered names or dates to leave the device.

import { en } from "@/lib/i18n/en";
import { Button } from "./_components/ui";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-headline-lg text-on-surface">{en.error.title}</h1>
      <p className="text-body-lg text-on-surface-variant">{en.error.body}</p>
      <Button onClick={() => retry()}>{en.error.retry}</Button>
    </main>
  );
}
