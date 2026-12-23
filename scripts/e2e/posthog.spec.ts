import { expect, test } from "@playwright/test";
import type { Route } from "@playwright/test";
import type { PostHog } from "posthog-js/dist/module.slim";

import { SITE_URL } from "../../src/lib/site";

test.use({ serviceWorkers: "block" });

test("replay loads locally only after PostHog enables recording", async ({
  context,
  page,
}) => {
  const config = Promise.withResolvers<Route>();
  const recorders: string[] = [];

  // Exercise the production origin guard without sending telemetry to the live site.
  await context.route("**/*", (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== SITE_URL) {
      return route.abort();
    }
    if (pathname.startsWith("/ingest/array/")) {
      config.resolve(route);
      return;
    }
    if (pathname.startsWith("/ingest/")) {
      return route.abort();
    }
    if (pathname.includes("recorder")) {
      recorders.push(pathname);
    }
    return route.fulfill({
      path: pathname === "/" ? "dist/index.html" : `dist${pathname}`,
    });
  });

  await page.goto(SITE_URL);
  const request = await config.promise;
  expect(recorders).toHaveLength(0);
  await request.fulfill({ json: { sessionRecording: { sampleRate: 1 } } });
  await expect
    .poll(() =>
      page.evaluate(() => (window.posthog as PostHog).sessionRecordingStarted())
    )
    .toBe(true);
  expect(recorders).toHaveLength(1);
});
