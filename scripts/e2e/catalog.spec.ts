import { expect, test } from "@playwright/test";

test("ultrawide registry lists keep paths and categories beside the results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto("/registry?category=program-execution");
  const catalog = page.locator("[data-catalog]");
  const categories = catalog.getByRole("radiogroup", { name: "Categories" });
  const selected = categories.getByRole("radio", { name: "Program Execution" });
  const picker = catalog.locator("[data-category-select]");
  const paths = catalog.locator("[data-catalog-rows] .entry-path");
  await expect(selected).toBeChecked();
  await expect(picker).toBeHidden();
  await expect(paths.first()).toBeVisible();
  const box = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const { left, right, width } = element.getBoundingClientRect();
      return { left, right, width };
    });
  const rail = await box(".workspace-rail");
  const trigger = await box(".workspace-bar [data-search-trigger]");
  const table = await box(".catalog-table");
  const filters = await box(".catalog-categories");
  expect(trigger.left).toBeGreaterThan(rail.left);
  expect(trigger.right).toBeLessThan(rail.right);
  expect(table.left - rail.right).toBeLessThan(64);
  expect(table.width).toBeGreaterThan(1700);
  expect(table.right).toBeLessThan(filters.left);
  expect(filters.right).toBeLessThanOrEqual(3440);

  await catalog.getByRole("button", { name: "Sort by Key path" }).click();
  const ascending = await paths.allTextContents();
  expect(ascending.length).toBeGreaterThan(1);
  expect(ascending).toEqual(
    ascending.toSorted(
      new Intl.Collator("en", {
        sensitivity: "base",
        numeric: true,
      }).compare
    )
  );
  const search = catalog.getByRole("searchbox");
  await search.fill(
    String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\RunMRU`
  );
  await expect(paths).toHaveCount(1);
  await expect(paths).toContainText("RunMRU");
  await search.press("Escape");
  await categories.getByRole("radio", { name: "Devices" }).check();
  await expect(picker).toHaveValue("devices");
  await expect(catalog.locator("[data-result-label]")).toHaveText("Devices");
  await page.goBack();
  await expect(selected).toBeChecked();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(categories).toBeHidden();
  await expect(picker).toBeVisible();
  await expect(picker).toHaveValue("program-execution");
  await expect(paths.first()).toBeHidden();
  await picker.selectOption("devices");
  await page.setViewportSize({ width: 2560, height: 1080 });
  await expect(
    categories.getByRole("radio", { name: "Devices" })
  ).toBeChecked();
});

test("a short ultrawide window reveals a linked category at the end of the panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2304, height: 760 });
  await page.goto("/registry?category=volume-shadow-copies");
  const active = page.getByRole("radio", { name: "Volume Shadow Copies" });
  await expect(active).toBeChecked();
  await expect(active).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("heading", { name: "Categories" })
  ).toBeInViewport();
});

test("wide event lists keep the search and category controls in view when scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 800 });
  await page.goto("/eventlogs?view=list");
  const catalog = page.locator("[data-catalog]");
  const categories = catalog.getByRole("radiogroup", { name: "Categories" });
  await expect(
    catalog.getByRole("button", { name: "Sort by Log file" })
  ).toBeVisible();
  await catalog
    .locator("[data-catalog-rows] a")
    .last()
    .scrollIntoViewIfNeeded();
  await expect(catalog.getByRole("searchbox")).toBeInViewport();
  await expect(categories).toBeInViewport();
  await categories.getByRole("radio", { name: "Security" }).check();
  const first = catalog.locator("[data-catalog-rows] .entry-path").first();
  await expect(first).toHaveText("Security.evtx");
  await expect(first).toBeInViewport();
  await categories.getByRole("radio", { name: "All categories" }).check();
  await expect(
    catalog.getByRole("button", { name: "List view" })
  ).toHaveAttribute("aria-pressed", "true");
  await catalog.getByRole("button", { name: "Category view" }).click();
  await expect(categories).toBeHidden();
  const picker = catalog.getByLabel("Filter by category");
  await picker.focus();
  await picker.selectOption("security");
  const security = categories.getByRole("radio", { name: "Security" });
  await expect(security).toBeFocused();
  await security.press("ArrowDown");
  await expect(categories.getByRole("radio", { name: "Sysmon" })).toBeFocused();
  await expect(picker).toHaveValue("sysmon");
});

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
