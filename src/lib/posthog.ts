import {
  AnalyticsExtensions,
  SessionReplayExtensions,
} from "posthog-js/dist/extension-bundles";
import posthog from "posthog-js/dist/module.slim";

import { SEARCH_QUERY_PARAM } from "./routes";

const privateAttributes = ["data-copy", "data-search", "props"];
const urlSuffix = /[?#]/u;

export default posthog.init("phc_uy3TYyzZOkZhuJOgUF0XR6r8FRiXACJkRoRQuGA24yB", {
  api_host: "/ingest",
  ui_host: "https://eu.posthog.com",
  defaults: "2026-08-30",
  __extensionClasses: {
    ...SessionReplayExtensions,
    autocapture: AnalyticsExtensions.autocapture,
    historyAutocapture: AnalyticsExtensions.historyAutocapture,
    webVitalsAutocapture: AnalyticsExtensions.webVitalsAutocapture,
  },
  // Count Astro navigations, not changes to catalog filters or shared rules.
  capture_pageview: "history_change",
  capture_pageleave: true,
  autocapture: {
    dom_event_allowlist: ["click"],
    element_attribute_ignorelist: privateAttributes,
    css_selector_ignorelist: ["a[href*='?q=']", "a[href^='#']", "[data-copy]"],
  },
  disable_capture_url_hashes: true,
  mask_personal_data_properties: true,
  custom_personal_data_properties: [SEARCH_QUERY_PARAM],
  // Resource timings can contain unmasked navigation URLs, including #s=.
  capture_performance: { network_timing: false, web_vitals: true },
  enable_recording_console_log: false,
  session_recording: {
    recordHeaders: false,
    recordBody: false,
    maskAllInputs: true,
    maskAttributeFn(name, value) {
      if (privateAttributes.includes(name)) {
        return "";
      }
      return name === "href" ? value.split(urlSuffix, 1)[0] : value;
    },
    maskTextSelector:
      "[data-empty-query], [data-result-label], #home-search-results p, [role=dialog] output",
  },
});
