// Crash reports (Sentry), private by construction. Only what's needed to fix a bug leaves the device: the error, where
// in the code, the app version and platform, the screen's name, and the buttons tapped just before (by kind, never by
// text). Never recovery words, keys, passwords, addresses, amounts, page text, typed text or web addresses: everything
// is filtered here before sending (scrub), and again on Ecrin's server. Reports go through Ecrin's server
// (/api/err), which adds the Sentry project and forwards them: Sentry never sees the user's IP address, and nothing is
// sent until the server has a Sentry project set (SENTRY_DSN). Users can switch them off in Settings.
export const CRASH_TUNNEL = "https://ecrinprotocol.app/api/err";

import { scrub } from "./scrub.js";

let on = false, Sentry = null;
/** Start crash reports (loads the library when first used, after the wallet has drawn). allowed(): the Settings switch. */
export async function startCrashReports({ version, platform, mode, allowed, screen }) {
  if (on) return; on = true;
  try {
    Sentry = await import("./sentry-min.js");
    Sentry.init({
      dsn: "https://ecrin@ecrinprotocol.app/1", // a stand-in: Ecrin's server puts the real Sentry project in
      tunnel: CRASH_TUNNEL,
      release: `ecrin-wallet@${version}`,
      environment: platform,
      sendDefaultPii: false,
      defaultIntegrations: false,
      integrations: [Sentry.globalHandlersIntegration(), Sentry.browserApiErrorsIntegration(), Sentry.linkedErrorsIntegration(), Sentry.dedupeIntegration(), Sentry.functionToStringIntegration(),
        Sentry.breadcrumbsIntegration({ console: false, dom: true, fetch: false, xhr: false, history: false, sentry: false })],
      maxBreadcrumbs: 20,
      beforeBreadcrumb: (b) => (b.category === "ui.click" ? b : null),
      beforeSend: (ev) => { if (!allowed()) return null; ev.tags = { ...(ev.tags || {}), platform, mode: mode(), screen: screen() || "home" }; return scrub(ev); },
    });
  } catch (_) { /* crash reports are never worth breaking the wallet for */ }
}
/** A message for the crash reports (a technical error the user was spared), when they're switched on. */
export function reportMessage(msg) { try { if (on && Sentry) Sentry.captureMessage(String(msg).slice(0, 300), "warning"); } catch (_) {} }
