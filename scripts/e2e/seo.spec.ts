import { expect, test } from "@playwright/test";

import { decodeShareState } from "../../src/lib/sigma/share";
import { clipboard, trackClipboard } from "./clipboard";

test.describe("access without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });

  test("the homepage offers a working route to the library", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("#home-search")).toBeHidden();
    await page
      .getByRole("link", { name: "Browse the library by topic" })
      .click();
    await expect(page.locator("#reference-heading")).toBeInViewport();
    await page.locator(".library a[href='/ai-framework']").first().click();
    await expect(page.locator("main h1")).toHaveText(/AI Framework/iu);
  });

  test("the converter offers the event reference without a loading spinner", async ({
    page,
  }) => {
    await page.goto("/converter");
    await expect(page.getByText("Loading editor…")).toBeHidden();
    await expect(
      page.getByText(/Enable JavaScript to run the Sigma editor/u)
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See an example" })
    ).toBeInViewport();
    const example = page.locator("#example");
    await expect(example.getByRole("button")).toHaveCount(0);
    await expect(
      example.getByRole("link", { name: /Open in Compare/u })
    ).toHaveCount(0);
    await expect(example.locator("pre")).toHaveText([
      /Image\|endswith/u,
      /EventID=4688 NewProcessName=/u,
      /imProcessCreate\s+\| where TargetProcessName endswith/u,
    ]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(375);
    await page
      .getByRole("link", { name: "look up Windows event IDs and fields" })
      .click();
    await expect(page).toHaveURL(/\/eventlogs$/u);
  });
});

test("phone users can jump from the converter heading to the example", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/converter");
  await page.getByRole("link", { name: "See an example" }).click();
  await expect(page.locator("#example-title")).toBeInViewport();
  await expect(
    page.getByRole("link", { name: /Open in Compare/u })
  ).toBeInViewport();
});

test("the converter example opens the same rule and copies the displayed query", async ({
  page,
}) => {
  await trackClipboard(page);
  await page.goto("/converter");
  await page.getByRole("link", { name: "See an example" }).click();
  const example = page.locator("#example");
  await expect(example).toBeInViewport();
  const link = example.getByRole("link", { name: /Open in Compare/u });
  const hash = new URL(await link.evaluate((a: HTMLAnchorElement) => a.href))
    .hash;
  const state = decodeShareState(
    new URLSearchParams(hash.slice(1)).get("s") ?? ""
  );
  const [rule, spl, kql] = await example.locator("pre code").allTextContents();
  expect(state).toEqual({
    rule,
    backend: "splunk",
    pipeline: "windows-audit",
    targets: ["splunk", "microsoft_sentinel"],
  });
  await example.getByRole("button", { name: "Copy Splunk SPL" }).click();
  await expect.poll(() => clipboard(page)).toBe(spl);
  await example
    .getByRole("button", { name: "Copy Microsoft Sentinel KQL" })
    .click();
  await expect.poll(() => clipboard(page)).toBe(kql);
});

test("the legacy Edge package points to the separate Chromium profile", async ({
  page,
}) => {
  await page.goto("/artifact/edge");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /legacy Edge data/u
  );
  await expect(page.locator("main")).toContainText(
    "Microsoft.MicrosoftEdge_8wekyb3d8bbwe"
  );
  await page.locator('main a[href="/artifact/edgechromium"]').first().click();
  await expect(page.locator("main")).toContainText("Edge\\User Data");
});
