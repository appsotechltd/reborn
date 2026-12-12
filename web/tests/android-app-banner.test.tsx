import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AndroidAppBanner } from "@/components/AndroidAppBanner";
import { APP_BANNER_KEY, PLAY_STORE_URL, bannerSnoozed, isAndroidBrowser } from "@/lib/android-app";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function setUA(ua: string) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(ua);
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("isAndroidBrowser", () => {
  it("is true for Android Chrome only", () => {
    expect(isAndroidBrowser(ANDROID)).toBe(true);
    expect(isAndroidBrowser(ANDROID_WEBVIEW)).toBe(false);
    expect(isAndroidBrowser(IPHONE)).toBe(false);
  });
});

describe("bannerSnoozed", () => {
  it("holds for 30 days after closing", () => {
    const now = Date.now();
    expect(bannerSnoozed(null, now)).toBe(false);
    expect(bannerSnoozed(String(now - 29 * 86400000), now)).toBe(true);
    expect(bannerSnoozed(String(now - 31 * 86400000), now)).toBe(false);
  });
});

describe("AndroidAppBanner", () => {
  it("offers the Play Store app on Android", () => {
    setUA(ANDROID);
    render(<AndroidAppBanner />);
    expect(screen.getByRole("link", { name: "Get the app" }).getAttribute("href")).toBe(PLAY_STORE_URL);
  });

  it("stays hidden on iPhone and in WebViews", () => {
    setUA(IPHONE);
    const { unmount } = render(<AndroidAppBanner />);
    expect(screen.queryByRole("link", { name: "Get the app" })).toBeNull();
    unmount();
    setUA(ANDROID_WEBVIEW);
    render(<AndroidAppBanner />);
    expect(screen.queryByRole("link", { name: "Get the app" })).toBeNull();
  });

  it("closes and remembers it", () => {
    setUA(ANDROID);
    const { unmount } = render(<AndroidAppBanner />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("link", { name: "Get the app" })).toBeNull();
    expect(window.localStorage.getItem(APP_BANNER_KEY)).not.toBeNull();
    unmount();
    render(<AndroidAppBanner />);
    expect(screen.queryByRole("link", { name: "Get the app" })).toBeNull();
  });
});
