import { expect, test } from "@playwright/test";

import { targetPagePath, targetPages } from "../../src/lib/sigma/targetPages";

const STORAGE_KEY = "dfirhub-converter-settings";

test("a target page opens on its own target and keeps other saved choices", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        autoConvert: false,
        multiMode: true,
        selectedBackend: "splunk",
        selectedPipeline: "sysmon",
      })
    );
  }, STORAGE_KEY);
  await page.goto("/converter/sigma-to-elastic");
  await expect(page.getByRole("button", { name: /^Target:/u })).toHaveText(
    /Elastic ES\|QL/u
  );
  await expect(
    page.getByRole("button", { name: /^Pipeline:/u })
  ).toHaveAccessibleName("Pipeline: ECS · Windows");
  await expect(
    page.getByRole("button", { name: "Compare backends" })
  ).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: "Auto-convert while typing" })
  ).toHaveAttribute("aria-pressed", "false");
});

test("the converter links to every target page", async ({ page }) => {
  await page.goto("/converter");
  for (const target of targetPages) {
    // oxlint-disable-next-line no-await-in-loop -- One page checks its links in order.
    await expect(
      page.locator(`main a[href="${targetPagePath(target)}"]`)
    ).toBeVisible();
  }
});

test("target pages show their queries without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/converter/sigma-to-kql");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Sigma to KQL converter"
  );
  await expect(page.locator(".converter-examples")).toContainText(
    "DeviceProcessEvents"
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://dfirhub.com/converter/sigma-to-kql"
  );
  await context.close();
});

test("target pages fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const target of targetPages) {
    // oxlint-disable-next-line no-await-in-loop -- Reuse one page.
    await page.goto(targetPagePath(target));
    // oxlint-disable-next-line no-await-in-loop -- Reuse one page.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, target.slug).toBeLessThanOrEqual(0);
  }
});
