"use client";

import { useState, useSyncExternalStore } from "react";
import { APP_BANNER_KEY, PLAY_STORE_URL, bannerSnoozed, isAndroidBrowser } from "@/lib/android-app";
import { WordmarkR } from "./WordmarkR";

/**
 * On Android browsers only: a slim strip above the header offering the Reborn app on Google Play.
 * Closing it hides it for 30 days. Rendered after hydration, so desktop and iPhone never see it.
 */
const noop = () => () => {};

/** Read on the client only; the server (and first hydration pass) renders nothing. */
function shouldOffer(): boolean {
  if (!isAndroidBrowser(navigator.userAgent)) return false;
  let dismissedAt: string | null = null;
  try {
    dismissedAt = window.localStorage.getItem(APP_BANNER_KEY);
  } catch {
    // Storage blocked: show it; closing still hides it for this page view.
  }
  return !bannerSnoozed(dismissedAt);
}

export function AndroidAppBanner() {
  const offer = useSyncExternalStore(noop, shouldOffer, () => false);
  const [closed, setClosed] = useState(false);
  const show = offer && !closed;

  if (!show) return null;

  function dismiss() {
    setClosed(true);
    try {
      window.localStorage.setItem(APP_BANNER_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }

  return (
    <div data-app-banner role="region" aria-label="Get the Reborn app" className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="-ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:text-fg"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span
          aria-hidden="true"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-bg font-serif text-2xl text-fg"
        >
          <WordmarkR />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-semibold text-fg">Reborn for Android</span>
          <span className="block truncate text-xs text-muted">Free on Google Play</span>
        </span>
        <a
          href={PLAY_STORE_URL}
          rel="noopener"
          className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-fg"
        >
          Get the app
        </a>
      </div>
    </div>
  );
}
