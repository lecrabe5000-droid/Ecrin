// Only the parts of Sentry the crash reports use. Importing the whole library would also bundle its optional
// features (feedback widget, replay) that can load code from Sentry's servers, which Chrome extensions (Manifest V3)
// must never contain. The build refuses any package with a link to load remote code.
export { init, captureMessage, globalHandlersIntegration, browserApiErrorsIntegration, linkedErrorsIntegration, dedupeIntegration, functionToStringIntegration, breadcrumbsIntegration } from "@sentry/browser";
