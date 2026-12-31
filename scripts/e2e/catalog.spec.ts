import { expect, test } from "@playwright/test";

test("the Apps table follows search directly and keeps its accessible result count", async ({
  page,
}) => {
  await page.goto("/category/apps");
  const browser = page.locator("[data-catalog]");
  const count = page.locator(".catalog-title .catalog-total");
  const links = browser.locator("[data-catalog-rows] [data-artifact-link]");
  await expect(links.first()).toBeVisible();
  const all = await links.count();
  await expect(count).toHaveText(String(all));
  const toolbar = await browser.locator("[data-catalog-toolbar]").boundingBox();
  const table = await browser.locator(".catalog-table").boundingBox();
  expect(table?.y).toBeCloseTo((toolbar?.y ?? 0) + (toolbar?.height ?? 0), 0);
  const input = browser.getByRole("searchbox");
  await input.fill("1Password");
  await expect(links).toHaveCount(1);
  await expect(count).toHaveText("1");
  await expect(browser.locator("[aria-live=polite][data-status]")).toHaveText(
    `1 of ${all} artifacts`
  );
  await expect(browser.locator(".scroll-viewport")).toHaveAccessibleName(
    /1Password/u
  );
  await input.clear();
  await expect(count).toHaveText(String(all));
});

test("catalog headings identify scenario links and compact category filters", async ({
  page,
}) => {
  const scope = page.locator(".catalog-heading .catalog-scope");
  await page.goto("/artifacts?scenario=execution");
  await expect(scope).toHaveText("Program Execution");
  await expect(scope).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/linux?category=ai-tools");
  await expect(scope).toHaveText("AI tools");
  await expect(scope).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(scope).toBeEmpty();
});

test("typing while the catalog loads keeps the query and the provider", async ({
  page,
}) => {
  // The new HTML can receive input before Astro runs the catalog listener.
  await page.addInitScript(() => {
    document.addEventListener(
      "astro:page-load",
      () => {
        const input = document.querySelector<HTMLInputElement>("#cloud-search");
        if (input) {
          input.focus();
          input.value = "AssumeRole";
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      },
      { capture: true, once: true }
    );
  });
  await page.goto("/cloud?provider=aws");
  await expect(page.locator("#cloud-search")).toHaveValue("AssumeRole");
  await expect(page.getByLabel("Filter by provider")).toHaveValue("aws");
  await expect(page.locator("#cloud-filtered-list")).toContainText(
    "AWS role sessions"
  );
  await expect(page).toHaveURL("/cloud?provider=aws&q=AssumeRole");
});

test.describe("catalog layout on a slow connection", () => {
  test.use({
    serviceWorkers: "block",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });

  test("the last layout choice survives a tap before the catalog module loads", async ({
    page,
  }) => {
    const scripts = Promise.withResolvers<null>();
    await page.route("**/_astro/*.js", async (route) => {
      await scripts.promise;
      await route.continue();
    });
    const catalog = page.locator("[data-catalog]");
    const list = catalog.getByRole("button", { name: "List view" });
    const grid = catalog.getByRole("button", { name: "Category view" });
    try {
      await page.goto("/artifacts", { waitUntil: "commit" });
      await list.tap();
      await expect(list).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL("/artifacts?view=list");
      await grid.press("Space");
      await expect(grid).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL("/artifacts");
      await list.tap();
    } finally {
      scripts.resolve(null);
    }

    const rows = catalog.locator("[data-catalog-rows] a[data-artifact-link]");
    const total = Number(await page.locator(".catalog-total").textContent());
    await expect(rows).toHaveCount(total);
    await expect(rows.first()).toBeVisible();
    await expect(list).toHaveAttribute("aria-pressed", "true");
    await grid.tap();
    await expect(catalog.locator("[data-default]")).toBeVisible();
    await expect(page).toHaveURL("/artifacts");
  });
});

test("early cloud choices survive initialization and repeated page loads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    document.addEventListener(
      "astro:page-load",
      () => {
        const provider = document.querySelector<HTMLSelectElement>(
          "[data-provider-select]"
        );
        const category = document.querySelector<HTMLSelectElement>(
          "[data-category-select]"
        );
        if (provider && category) {
          provider.value = "aws";
          category.value = "workloads";
        }
      },
      { capture: true, once: true }
    );
  });
  await page.goto("/cloud");
  const link = page.locator('[data-results] a[href="/cloud/aws-eks"]');
  await expect(link).toBeVisible();
  await page.evaluate(() =>
    document.dispatchEvent(new Event("astro:page-load"))
  );
  await expect(link).toBeVisible();
  await expect(page.getByLabel("Filter by provider")).toHaveValue("aws");
  await expect(page.getByLabel("Filter by category")).toHaveValue("workloads");
});

test("cloud provider, category and text filters work together and survive history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cloud?provider=aws");
  const provider = page.getByLabel("Filter by provider");
  const category = page.getByLabel("Filter by category");
  const rows = page.locator("#cloud-filtered-list li");
  const input = page.locator("#cloud-search");
  await expect(provider).toHaveValue("aws");
  await expect(rows.first()).toHaveAttribute("data-provider", "aws");
  await category.selectOption("cloud-storage");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Amazon S3");
  await provider.selectOption("azure");
  await expect(rows.first()).toContainText("Azure Blob");
  await input.fill("RequesterObjectId");
  await expect(page).toHaveURL(/provider=azure.*q=RequesterObjectId/u);
  await provider.selectOption("gcp");
  await expect(page.locator("#cloud-empty")).toContainText("Google Cloud");
  await page.goBack();
  await expect(provider).toHaveValue("azure");
  await expect(input).toHaveValue("RequesterObjectId");
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page).toHaveURL("/cloud");
  await expect(provider).toHaveValue("");
  await expect(category).toHaveValue("");
  await expect(page.locator("#cloud-default-view")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 2600, height: 1050 });
  await provider.selectOption("gcp");
  await expect(provider).toBeVisible();
  await expect(category).toBeHidden();
  await page.getByRole("radio", { name: "Cloud storage" }).check();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Google Cloud Storage");
});

test("cloud query samples download with the names used in the command", async ({
  page,
}) => {
  await page.goto("/cloud/snowflake-access");
  const samples = page.locator("main a[download]");
  await expect(samples).toHaveCount(3);
  const command = page.locator(".query-editor");
  await Promise.all(
    (await samples.all()).map(async (link) => {
      const file = await link.getAttribute("download");
      expect(file).toBeTruthy();
      await expect(link).toHaveAttribute("href", `/samples/cloud/${file}`);
      await expect(command).toContainText(String(file));
      const response = await page.request.get(`/samples/cloud/${file}`);
      expect((await response.json()).length).toBeGreaterThan(0);
    })
  );
  const request = page.waitForEvent("download");
  await samples.first().click();
  const download = await request;
  await expect(command).toContainText(download.suggestedFilename());
  expect(await download.failure()).toBeNull();
});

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
  expect(trigger.left).toBeGreaterThanOrEqual(rail.left);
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
  await expect(paths.first()).toBeVisible();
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
  const catalogTitle = await page.title();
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
  await expect(page).not.toHaveTitle(catalogTitle);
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

test("event questions keep the channel and select an exact ID", async ({
  page,
}) => {
  await page.goto("/eventlogs");
  const browser = page.locator("[data-catalog]");
  const input = browser.getByRole("searchbox");
  const rows = browser.locator("[data-catalog-rows] a");
  await input.fill("Event 4688");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute(
    "href",
    "/eventlogs/security/4688"
  );
  await input.fill("What is Sysmon Event ID 1?");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute("href", "/eventlogs/sysmon/1");
});

test("shared event IDs keep long log names readable and keyboard accessible on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/eventlogs/2");
  const cards = page.locator("main [data-artifact-link]");
  expect(await cards.count()).toBeGreaterThan(2);
  await expect(cards.first()).toHaveAccessibleName(/Sysmon/u);
  expect(
    await cards.evaluateAll((links) =>
      links.every((link) => link.scrollWidth <= link.clientWidth)
    )
  ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(320);
  await page.keyboard.press("j");
  await expect(cards.first()).toBeFocused();
  await page.keyboard.press("k");
  await expect(cards.last()).toBeFocused();
  await expect(cards.last()).toBeInViewport();
});

test.describe("server-rendered directory", () => {
  test.use({ javaScriptEnabled: false });

  test("event ID 1005 shows both meanings and links directly to the matching logs", async ({
    page,
  }) => {
    await page.goto("/eventlogs/1005");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Antimalware scan failed.*Mobile device connected via MTP\)\.$/u
    );
    const chooser = page.getByRole("region", { name: "Choose a log" });
    const defender = chooser.getByRole("link", {
      name: "Windows Defender Antimalware scan failed",
    });
    const mtp = chooser.getByRole("link", {
      name: "WPD-MTPClassDriver Mobile device connected via MTP",
    });
    await expect(defender).toHaveAttribute(
      "href",
      "/eventlogs/windows-defender/1005"
    );
    await expect(defender.locator("code")).toHaveText([
      "Microsoft-Windows-Windows Defender/Operational",
      "Microsoft-Windows-Windows Defender%4Operational.evtx",
    ]);
    await expect(mtp.locator("code")).toHaveText([
      "Microsoft-Windows-WPD-MTPClassDriver/Operational",
      "Microsoft-Windows-WPD-MTPClassDriver%4Operational.evtx",
    ]);
    await mtp.click();
    await expect(page).toHaveURL("/eventlogs/wpd-mtpclassdriver/1005");
  });

  test("category previews expose all links without scripting", async ({
    page,
  }) => {
    await page.goto("/artifacts?view=list&q=Prefetch");
    const help = page.locator("[data-catalog] noscript p");
    await expect(help).toBeVisible();
    await expect(help).toContainText(
      "All artifacts in this catalog are shown below. Use your browser’s Find in Page"
    );
    const total = Number(await page.locator(".catalog-total").textContent());
    await expect(
      page.locator("[data-default] a[data-artifact-link]")
    ).toHaveCount(total);
    const apps = page.locator('[data-category="apps"] a');
    expect(await apps.count()).toBeGreaterThan(6);
    await expect(apps.last()).toBeVisible();
    await expect(page.locator("[data-catalog-toolbar]")).toBeHidden();
  });
});

for (const catalog of ["kubernetes", "containers", "linux"]) {
  test(`${catalog} uses compact cards and exposes every entry in list view`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1720, height: 1000 });
    await page.goto(`/${catalog}`);
    const cards = page.locator(".catalog-group .entry-summary");
    const count = await cards.count();
    expect(count).toBeGreaterThan(12);
    await expect(cards.first()).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(cards.first()).toBeHidden();
    await page.getByRole("button", { name: "List view" }).click();
    const rows = page.locator("[data-catalog-rows] [data-artifact-link]");
    await expect(rows).toHaveCount(count);
    const last = rows.last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
}

for (const path of [
  "/category/apps",
  "/registry?view=list",
  "/eventlogs?view=list",
  "/dashboard",
]) {
  test(`scrolling ${path} pins column headings and shadows only the hidden rows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto(path);
    const frame = page.locator(".scroll-frame:has([data-scroll-heading])");
    const viewport = frame.locator(".scroll-viewport");
    const headers = frame.locator("[data-scroll-heading]");
    await expect(viewport).toHaveCSS("opacity", "1", { pseudo: "after" });
    await expect(viewport).toHaveCSS("opacity", "0", { pseudo: "before" });
    const start = await headers.evaluate(
      (el) => el.getBoundingClientRect().top
    );
    await viewport.evaluate((el) => {
      el.scrollTop = 90;
    });
    await expect(viewport).toHaveCSS("opacity", "1", { pseudo: "before" });
    await expect(viewport).toHaveCSS("opacity", "1", { pseudo: "after" });
    await viewport.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(viewport).toHaveCSS("opacity", "0", { pseudo: "after" });
    await expect(viewport).toHaveCSS("opacity", "1", { pseudo: "before" });
    expect(
      await headers.evaluate((el) => el.getBoundingClientRect().top)
    ).toBeCloseTo(start, 0);
    await headers.getByRole("button").first().click();
    await expect(viewport).toHaveCSS("opacity", "0", { pseudo: "before" });
    await expect(viewport).toHaveCSS("opacity", "1", { pseudo: "after" });
  });
}

test("a shortened Windows location reveals the original path on hover and keyboard focus", async ({
  page,
}) => {
  await page.goto("/category/apps");
  const frame = page.locator(".catalog-table");
  const downloader = frame.getByRole("link", { name: /^4KVideoDownloader/u });
  await downloader.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toContainText("4K Video Downloader");
  const preview = await tip.boundingBox();
  const row = await downloader.boundingBox();
  expect(preview && row && preview.y + preview.height <= row.y).toBe(true);
  await expect(tip).toHaveCSS("pointer-events", "none");

  const link = frame.getByRole("link", { name: /^1Password/u });
  await expect(link).toBeVisible();
  await link.hover();
  await expect(tip).toContainText(
    String.raw`C:\Users\%user%\AppData\Local\1password`
  );
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();
  await page.locator("main").getByRole("searchbox").press("ArrowDown");
  await expect(link).toBeFocused();
  await expect(tip).toBeVisible();
  await expect(link).toHaveAccessibleDescription(
    (await tip.textContent()) ?? ""
  );
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await expect(link).toBeFocused();
  await page.setViewportSize({ width: 390, height: 760 });
  expect(await frame.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator("main").getByRole("searchbox").fill("1password");
  await expect(frame.locator(".scroll-viewport")).toHaveCSS("opacity", "0", {
    pseudo: "after",
  });
});

test("a filename search uses the matching path and restores the original result", async ({
  page,
}) => {
  await page.goto("/category/apps");
  const input = page.locator("#category-search");
  const link = page.locator('#category-targets a[href^="/artifact/anydesk"]');
  await input.fill("Connection_Trace.TXT");
  await input.press("ArrowDown");
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute(
    "href",
    "/artifact/anydesk?path=Connection_Trace.TXT"
  );
  await expect(link.locator(".entry-path")).toHaveText(
    String.raw`%AppData%\AnyDesk\connection_trace.txt`
  );
  await expect(page.getByRole("tooltip")).toHaveText(
    String.raw`C:\Users\%user%\AppData\Roaming\AnyDesk\connection_trace.txt`
  );
  await input.fill("AnyDesk");
  await expect(link).toHaveAttribute("href", "/artifact/anydesk");
  await expect(link.locator(".entry-path")).toHaveText(
    String.raw`%AppData%\AnyDesk\*.trace`
  );

  await page.goto("/artifacts?q=connection_trace.txt");
  const result = page.locator(
    '[data-catalog-rows] a[href="/artifact/anydesk?path=connection_trace.txt"]'
  );
  await expect(result.locator(".entry-path")).toContainText(
    "connection_trace.txt"
  );
  await page.locator("#artifacts-search").press("Escape");
  await expect(
    page.locator('.catalog-group a[href="/artifact/anydesk"]')
  ).toBeVisible();
});

test("a shortened location finds the same file in Apps and on the artifact", async ({
  page,
}) => {
  await page.goto("/category/apps");
  const query = String.raw`%AppData%\AnyDesk\connection_trace.txt`;
  await page.locator("#category-search").fill(query);
  const link = page.locator(
    '#category-targets a[href^="/artifact/anydesk?path="]'
  );
  await expect(link.locator(".entry-path")).toHaveText(query);
  await link.click();
  await expect(
    page.getByRole("searchbox", { name: "Filter paths" })
  ).toHaveValue(query);
  const result = page.locator(".path-entry:visible code");
  await expect(result).toHaveCount(1);
  await expect(result).toHaveText(
    String.raw`C:\Users\%user%\AppData\Roaming\AnyDesk\connection_trace.txt`
  );
  await page.getByRole("button", { name: "Clear path filters" }).click();
  await expect(page).toHaveURL("/artifact/anydesk");
  await expect(result).toHaveCount(11);
});

test.describe("touch path previews", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  for (const path of ["/artifacts", "/eventlogs"]) {
    test(`${path} keeps every location actionable and adds icons near the viewport`, async ({
      page,
    }) => {
      await page.goto(path);
      const catalog = page.locator("[data-catalog]");
      const links = catalog.locator("a[data-artifact-link][data-full-path]");
      const count = await links.count();
      await catalog.getByRole("button", { name: "List view" }).tap();
      const copies = catalog.locator("[data-catalog-rows] .location-copy");
      await expect(copies).toHaveCount(count);
      await expect(copies.first().locator(".copy-icon")).toBeVisible();
      expect(await copies.locator(".copy-icon").count()).toBeLessThan(count);

      const middle = copies.nth(Math.floor(count / 2));
      await middle.focus();
      await expect(middle).toBeFocused();
      await expect(middle).toHaveAccessibleName(/^Copy .+ for .+/u);
      await expect(middle.locator(".copy-icon")).toBeVisible();
      const last = copies.last();
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      await expect(last.locator(".copy-icon")).toBeVisible();
      const toggle = last.locator("..").locator(".path-toggle");
      await expect(toggle.locator("svg")).toBeVisible();
      await toggle.tap();
      const tip = page.getByRole("tooltip");
      await expect(tip).toHaveText(
        (await last.getAttribute("data-copy")) ?? ""
      );
      await expect(tip).toBeInViewport({ ratio: 1 });
    });
  }

  test("the filename stays visible and the preview is separate from the row link", async ({
    page,
  }) => {
    await page.goto("/category/apps");
    const file = page.locator(
      '#category-targets a[href="/artifact/1password"] .entry-path > span:last-child'
    );
    await expect(file).toContainText("1Password10.sqlite");
    expect(await file.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true
    );
    const toggle = page.getByRole("button", {
      name: "Preview full path for 1Password",
    });
    await toggle.tap();
    const tip = page.getByRole("tooltip");
    await expect(tip).toHaveText(
      String.raw`C:\Users\%user%\AppData\Local\1password\data\1Password10.sqlite`
    );
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.tap();
    await expect(tip).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await page.locator("#category-search").fill("connection_trace.txt");
    const link = page.locator(
      '#category-targets a[href="/artifact/anydesk?path=connection_trace.txt"]'
    );
    await expect(link.locator("button")).toHaveCount(0);
    await link.tap();
    await expect(page).toHaveURL("/artifact/anydesk?path=connection_trace.txt");
    await expect(
      page.getByRole("searchbox", { name: "Filter paths" })
    ).toHaveValue("connection_trace.txt");
    await expect(page.locator(".path-entry:visible")).toHaveCount(2);
  });
});

for (const id of ["apps", "ai-tools", "compound"]) {
  test(`both routes for ${id} show identical rows, locations and counts`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const rows = page.locator("[data-catalog-rows] li");
    const snapshot = () =>
      rows.evaluateAll((items) =>
        items.map((item) => ({
          href: item.querySelector("a")?.getAttribute("href"),
          text: item.textContent,
          copy: item.querySelector("[data-copy]")?.getAttribute("data-copy"),
        }))
      );
    await page.goto(`/category/${id}`);
    await expect(rows.first().locator(".entry-path")).toBeVisible();
    await expect(rows.first().locator(".entry-count")).toBeVisible();
    const standalone = await snapshot();
    await page.goto(`/artifacts?category=${id}`);
    await expect(rows).toHaveCount(standalone.length);
    await expect(rows.first().locator(".entry-path")).toBeVisible();
    await expect(rows.first().locator(".entry-detail")).toBeHidden();
    expect(await snapshot()).toEqual(standalone);
  });
}

test("switching categories and widening an empty search preserve the query", async ({
  page,
}) => {
  await page.goto("/category/apps?q=Prefetch");
  await page.getByRole("button", { name: "Switch category: Apps" }).click();
  await page
    .getByRole("navigation", { name: "Artifact categories" })
    .getByRole("link", { name: /Windows/u })
    .click();
  await expect(page).toHaveURL("/category/windows?q=Prefetch");
  const input = page.locator("#category-search");
  await expect(input).toHaveValue("Prefetch");
  await expect(
    page.locator('#category-targets a[href="/artifact/prefetch"]')
  ).toBeVisible();
  await input.fill("1Password10.sqlite");
  await page.getByRole("link", { name: "Search all artifacts" }).click();
  await expect(page).toHaveURL("/artifacts?q=1Password10.sqlite");
  await expect(
    page.locator('[data-catalog-rows] a[href^="/artifact/1password"]')
  ).toBeVisible();
});

for (const [url, slug, query, expected] of [
  ["/linux?view=list", "ssh-logins", "/var/log/secure", "/var/log/secure*"],
  [
    "/category/apps",
    "anydesk",
    "connection_trace.txt",
    String.raw`C:\Users\%user%\AppData\Roaming\AnyDesk\connection_trace.txt`,
  ],
]) {
  test(`${url} copies the matched location without opening a reference`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let value = "";
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: (text: string) => {
            value = text;
            return Promise.resolve();
          },
          readText: () => Promise.resolve(value),
        },
      });
    });
    await page.goto(url);
    const input = page.locator("main [data-search-input]");
    const row = page.locator(`[data-catalog-rows] li[data-slug="${slug}"]`);
    const copy = row.locator(".location-copy");
    await expect(copy).toBeVisible();
    const original = await copy.getAttribute("data-copy");
    expect(original).toBeTruthy();
    expect(original).not.toBe(expected);
    await input.fill(query);
    await expect(row.locator(".entry-path")).toContainText(query);
    await copy.click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(expected);
    await expect(copy).toHaveAttribute("data-copied");
    await input.press("Escape");
    await expect(copy).toHaveAttribute("data-copy", original ?? "");
    await expect(copy).not.toHaveAttribute("data-copied");
  });
}

test("collections keep task examples and search by included artifact on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/collections");
  const rows = page.locator("#collections-list li");
  const first = rows.first();
  await expect(first.locator(".entry-name")).toHaveText("Windows essentials");
  await expect(first.locator(".entry-path")).toBeVisible();
  await expect(first.locator(".entry-path")).toContainText("Event logs");
  await expect(rows.locator(".location-copy")).toHaveCount(0);
  await page.locator("#collections-search").fill("AnyDesk");
  await expect(
    page.locator('#collections-list a[href="/artifact/remoteadmin"]')
  ).toBeVisible();
  await expect(page).toHaveURL("/collections?q=AnyDesk");
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page).toHaveURL("/collections");
});

for (const path of ["/category/apps", "/registry?view=list"]) {
  test(`Back restores the sorted list position on ${path}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(path);
    const sort = page.getByRole("button", {
      name: "Sort by Artifact",
      exact: true,
    });
    await sort.click();
    await sort.click();
    await expect(sort).toHaveAttribute("data-direction", "descending");
    const rows = page.locator("[data-catalog-rows] [data-artifact-link]");
    const last = rows.last();
    const href = await last.getAttribute("href");
    await last.scrollIntoViewIfNeeded();
    await last.click();
    await expect(page.locator("main.reference-detail")).toBeVisible();
    await page.goBack();
    await expect(sort).toHaveAttribute("data-direction", "descending");
    await expect(last).toHaveAttribute("href", href ?? "");
    await expect(last).toBeInViewport();
    await page.getByRole("link", { name: "Back to top" }).click();
    await expect(rows.first()).toBeInViewport();
  });
}

test("shared event IDs identify the log in each mobile row and action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/eventlogs?q=4104");
  const results = page.locator("[data-catalog-rows]");
  const labels = await results
    .locator(".location-copy")
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute("aria-label"))
    );
  expect(labels.length).toBeGreaterThan(1);
  expect(new Set(labels).size).toBe(labels.length);
  await expect(results.locator(".entry-detail").first()).toBeVisible();
});
