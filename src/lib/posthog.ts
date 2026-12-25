import "posthog-js/dist/web-vitals-with-attribution";
import {
  AnalyticsExtensions,
  ErrorTrackingExtensions,
  SessionReplayExtensions,
} from "posthog-js/dist/extension-bundles";
import posthog from "posthog-js/dist/module.slim";
// Vite bundles and minifies this standalone script. PostHog runs it on the page.
import recorderUrl from "posthog-js/dist/posthog-recorder.js?worker&url";

import { CONVERTER_PATH, stripHtmlExtension } from "./routes";

const onConverter = () =>
  `${stripHtmlExtension(location.pathname)}/`.startsWith(`${CONVERTER_PATH}/`);

const client = posthog.init("phc_uy3TYyzZOkZhuJOgUF0XR6r8FRiXACJkRoRQuGA24yB", {
  api_host: "/ingest",
  ui_host: "https://eu.posthog.com",
  defaults: "2026-08-30",
  prepare_external_dependency_script(script) {
    // Keep integrity-pinned scripts and the SDK's unversioned fallback on the EU proxy.
    if (
      !script.integrity &&
      /\/static\/[^/]+\/(?:lazy-)?recorder\.js$/u.test(
        new URL(script.src).pathname
      )
    ) {
      script.src = recorderUrl;
    }
    return script;
  },
  __extensionClasses: {
    ...ErrorTrackingExtensions,
    ...SessionReplayExtensions,
    autocapture: AnalyticsExtensions.autocapture,
    historyAutocapture: AnalyticsExtensions.historyAutocapture,
    webVitalsAutocapture: AnalyticsExtensions.webVitalsAutocapture,
  },
  // Count Astro navigations, not changes to catalog filters or shared rules.
  capture_pageview: "history_change",
  capture_pageleave: true,
  capture_exceptions: onConverter(),
  autocapture: { dom_event_allowlist: ["click"] },
  capture_performance: { network_timing: false, web_vitals: true },
  enable_recording_console_log: false,
  session_recording: {
    recordHeaders: false,
    recordBody: false,
    maskAllInputs: false,
  },
});

document.addEventListener("astro:after-swap", () => {
  const enabled = onConverter();
  if (client.config.capture_exceptions !== enabled) {
    client.set_config({ capture_exceptions: enabled });
  }
});

export default client;
