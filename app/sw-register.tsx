"use client";

import { useEffect } from "react";

// Registers the app-shell service worker in production builds only,
// so `npm run dev` never serves stale cached code.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is a nice-to-have; never surface this to the user.
    });
  }, []);
  return null;
}
