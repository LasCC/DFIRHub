import { expect, test } from "@playwright/test";
import type { Route } from "@playwright/test";
import type { PostHog } from "posthog-js/dist/module.slim";

import { SITE_URL } from "../../src/lib/site";

test.use({ serviceWorkers: "block" });

test("a mobile replay keeps the converter's compact navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 384, height: 652 });
  await page.goto("/converter");
  await expect(page.getByRole("button", { name: /^Target:/u })).toBeVisible();
  const menu = { name: "Open navigation menu" };
  await expect(page.getByRole("button", menu)).toBeVisible();

  // Replay restores the live DOM in a frame where scripts cannot run.
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.sandbox.add("allow-same-origin");
    frame.width = String(window.innerWidth);
    frame.height = String(window.innerHeight);
    frame.srcdoc = `<!doctype html>${document.documentElement.outerHTML}`;
    document.body.append(frame);
  });
  const replay = page.frameLocator("iframe");
  await expect(replay.getByRole("button", menu)).toBeVisible();
  await expect(replay.locator(".workspace-rail")).toBeHidden();
  await expect(
    replay.getByRole("button", { name: "About targets and pipelines" })
  ).toBeVisible();
  await expect(replay.getByRole("button", { name: /^Target:/u })).toBeVisible();
});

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
