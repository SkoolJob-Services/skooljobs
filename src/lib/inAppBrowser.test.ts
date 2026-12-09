import { describe, expect, it } from "vitest";
import { inAppBrowser, openInBrowserHref } from "./inAppBrowser";

const UA = {
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
  webviewAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  safariIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  gmailIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  chromeIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1",
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0",
  whatsappAndroid: "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 WhatsApp/2.24",
  desktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
};

describe("in-app browsers", () => {
  it("tells built-in browsers from real ones", () => {
    expect(inAppBrowser(UA.chromeAndroid).inApp).toBe(false);
    expect(inAppBrowser(UA.safariIos).inApp).toBe(false);
    expect(inAppBrowser(UA.chromeIos).inApp).toBe(false);
    expect(inAppBrowser(UA.desktop).inApp).toBe(false);
    expect(inAppBrowser(UA.webviewAndroid)).toEqual({ inApp: true, platform: "android" });
    expect(inAppBrowser(UA.gmailIos)).toEqual({ inApp: true, platform: "ios" });
    expect(inAppBrowser(UA.instagram)).toEqual({ inApp: true, app: "Instagram", platform: "ios" });
    expect(inAppBrowser(UA.whatsappAndroid).app).toBe("WhatsApp");
  });

  it("builds a link that opens the phone's browser", () => {
    const url = "https://dev.skooljobs.com/invite?token=abc";
    expect(openInBrowserHref(url, "android")).toBe("intent://dev.skooljobs.com/invite?token=abc#Intent;scheme=https;package=com.android.chrome;end");
    expect(openInBrowserHref(url, "ios")).toBe("x-safari-https://dev.skooljobs.com/invite?token=abc");
    expect(openInBrowserHref(url, "other")).toBeUndefined();
  });
});
