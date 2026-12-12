/** Reborn's Android app on Google Play (live since the 2026-12 production release). */
export const ANDROID_PACKAGE = "com.appsotech.reborn";
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

/** Where a dismissal of the "Get the app" banner is remembered, and for how long. */
export const APP_BANNER_KEY = "reborn.appBanner.dismissedAt";
export const APP_BANNER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * True for a phone or tablet browser on Android. False inside Android WebViews ("; wv)"),
 * which is how other apps (and our own app) show web pages, where offering the app makes no sense.
 */
export function isAndroidBrowser(userAgent: string): boolean {
  return /Android/i.test(userAgent) && !/;\s*wv\)/.test(userAgent);
}

/** Whether the banner was dismissed recently enough to stay hidden. */
export function bannerSnoozed(dismissedAt: string | null, now = Date.now()): boolean {
  const t = Number(dismissedAt);
  return Number.isFinite(t) && t > 0 && now - t < APP_BANNER_SNOOZE_MS;
}
