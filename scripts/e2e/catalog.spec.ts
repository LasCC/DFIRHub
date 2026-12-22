import { expect, test } from "@playwright/test";

test("category artwork and navigation follow the selected artifact category", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/artifacts");
  const cards = page.locator("a.category-title");
  await expect(cards.first()).toBeVisible();
  await expect
    .poll(() =>
      cards.evaluateAll((links) =>
        links.every((link) => Boolean(link.querySelector("img")?.naturalWidth))
      )
    )
    .toBe(true);

  await cards.filter({ hasText: "Apps" }).click();
  const emblem = page.locator(".catalog-heading .category-art img");
  await expect(emblem).toHaveAttribute("src", "/categories/apps.svg");
  await page.getByRole("button", { name: "Switch category: Apps" }).click();
  const menu = page.getByRole("navigation", { name: "Artifact categories" });
  await expect(menu.locator('[aria-current="page"]')).toContainText("Apps");
  await menu.getByRole("link", { name: /Windows/u }).click();
  await expect(page).toHaveURL("/category/windows");
  await expect(emblem).toHaveAttribute("src", "/categories/windows.svg");
});

test("the artifact list sorts and restores its category cards after filtering", async ({
  page,
}) => {
  await page.goto("/artifacts?view=list");
  const browser = page.locator("[data-catalog]");
  const view = browser.getByRole("button", { name: "List view" });
  await expect(view).toHaveAttribute("aria-pressed", "true");
  const sort = browser.getByRole("button", { name: "Sort by Includes" });
  const counts = browser.locator("[data-catalog-rows] .entry-count");
  await sort.click();
  const ascending = await counts.allTextContents();
  expect(ascending.length).toBeGreaterThan(1);
  const values = ascending.map((count) => Number(count.split(" ")[0]));
  expect(values).toEqual(values.toSorted((a, b) => a - b));
  await sort.click();
  await expect(counts).toHaveText(ascending.toReversed());

  const category = browser.getByLabel("Filter by category");
  await category.selectOption("windows");
  const input = browser.getByRole("searchbox");
  await input.fill("*.pf");
  const prefetch = browser.locator(
    '[data-catalog-rows] a[href="/artifact/prefetch"]'
  );
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get("category") === "windows" &&
      url.searchParams.get("q") === "*.pf"
  );
  await expect(prefetch).toBeVisible();
  await input.press("Escape");
  await expect(input).toBeFocused();
  await expect(category).toHaveValue("windows");
  await browser.getByRole("button", { name: "Reset filters" }).click();
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await browser.getByRole("button", { name: "Category view" }).click();
  await expect(page).toHaveURL("/artifacts");
  await expect(
    browser.locator('[data-category="windows"] a[href="/artifact/prefetch"]')
  ).toBeVisible();
});

test("a narrow event list selects the exact ID before prefixes with the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/eventlogs?category=sysmon");
  const browser = page.locator("[data-catalog]");
  await expect(browser.getByLabel("Filter by category")).toHaveValue("sysmon");
  await page.keyboard.press("/");
  const input = browser.getByRole("searchbox");
  await expect(input).toBeFocused();
  await input.fill("1");
  await input.press("ArrowDown");
  const rows = browser.locator("[data-catalog-rows] a");
  await expect(rows.first()).toHaveAttribute("href", "/eventlogs/sysmon/1");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(input).toBeFocused();
  await input.press("Enter");
  await expect(page).toHaveURL("/eventlogs/sysmon/1");
});

test.describe("server-rendered directory", () => {
  test.use({ javaScriptEnabled: false });

  test("category previews expose all links without scripting", async ({
    page,
  }) => {
    await page.goto("/artifacts");
    const apps = page.locator('[data-category="apps"] a');
    expect(await apps.count()).toBeGreaterThan(6);
    await expect(apps.last()).toBeVisible();
    await expect(page.locator("[data-catalog-toolbar]")).toBeHidden();
  });
});
