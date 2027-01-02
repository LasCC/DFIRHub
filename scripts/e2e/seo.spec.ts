import { expect, test } from "@playwright/test";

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
    await page
      .getByRole("link", { name: "look up Windows event IDs and fields" })
      .click();
    await expect(page).toHaveURL(/\/eventlogs$/u);
  });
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
