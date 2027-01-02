import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const toolbar = (page: Page) =>
  page.locator("astro-island:not([ssr]) .directory-tools");
const navigation = (page: Page) =>
  page.getByRole("navigation", { name: "Main navigation" });
const dashboard = async (page: Page) => {
  await page.goto("/dashboard");
  await expect(toolbar(page)).toBeVisible();
};

test("workspace motion follows navigation and stays still during filtering", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/artifacts");
  const card = page.locator(".catalog-grid .catalog-card").last();
  await expect
    .poll(() => card.evaluate((node) => Number(getComputedStyle(node).opacity)))
    .toBeLessThan(1);
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveCSS("opacity", "1");
  const group = navigation(page).locator('[data-source="artifacts"]');
  const first = group.locator(".nav-children a").first();
  await expect(first).toHaveCSS("animation-name", "none");
  await group.locator("summary").click();
  await group.locator("summary").click();
  await expect(first).toHaveCSS("animation-name", "branch-in");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(first).toHaveCSS("animation-name", "none");
  await expect(card).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    document.addEventListener("animationstart", (event) => {
      if (
        event.animationName === "workspace-enter" &&
        event.target instanceof HTMLElement
      ) {
        const { target } = event;
        target.dataset.entrances = String(
          Number(target.dataset.entrances ?? 0) + 1
        );
      }
    });
  });
  await navigation(page)
    .getByRole("link", { name: "Dashboard", exact: true })
    .click();
  const content = page.locator("main.dashboard");
  await expect(content).toHaveAttribute("data-entrances", "1");
  await expect(page.locator(".workspace-rail")).not.toHaveAttribute(
    "data-entrances"
  );
  await toolbar(page).getByRole("searchbox").fill("4624");
  await expect(page.locator(".directory-row").first()).toContainText("4624");
  await expect(content).toHaveAttribute("data-entrances", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await navigation(page)
    .getByRole("link", { name: "Saved", exact: true })
    .click();
  await expect(page).toHaveURL("/dashboard?view=saved");
  await expect(content).toHaveCSS("animation-name", "none");
});

test("clicking a library name animates its categories only when opening the group", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/dashboard");
  const cloud = navigation(page).locator('[data-source="cloud"]');
  const label = cloud.getByRole("link", { name: "Cloud", exact: true });
  const category = cloud.getByRole("link", { name: "Control plane" });

  await label.click();
  await expect(page).toHaveURL("/cloud");
  await expect(category).toHaveCSS("animation-name", "branch-in");
  await category.click();
  await expect(page).toHaveURL("/cloud?category=control-plane");
  await expect(category).toHaveCSS("animation-name", "none");
});

test.describe("opening the library on a slow connection", () => {
  test.use({ serviceWorkers: "block" });

  async function delayLibrary(page: Page, url: string) {
    const gate = Promise.withResolvers<null>();
    await page.route("**/ReferenceTable.*", async (route) => {
      await gate.promise;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "commit" });
    return () => gate.resolve(null);
  }

  test("Saved never displays the public catalog while reading this browser's bookmarks", async ({
    page,
  }) => {
    const release = await delayLibrary(page, "/dashboard?view=saved");
    try {
      await expect(page.locator(".library-pending")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Saved references", exact: true })
      ).toBeVisible();
      await expect(page.locator(".directory-row").first()).toBeHidden();
    } finally {
      release();
    }
    await expect(
      page.getByRole("heading", { name: "No saved references yet" })
    ).toBeVisible();
    await expect(page.locator(".library-pending")).toBeHidden();
  });

  test("a search typed before the library loads is applied to the table and URL", async ({
    page,
  }) => {
    const release = await delayLibrary(page, "/dashboard");
    const input = page.getByRole("searchbox", { name: "Filter references" });
    try {
      await input.fill("4624");
    } finally {
      release();
    }
    await expect(toolbar(page)).toBeVisible();
    await expect(input).toHaveValue("4624");
    await expect(page).toHaveURL("/dashboard?q=4624");
    await expect(page.locator(".directory-row").first()).toContainText("4624");
  });

  test("the first 50 links work before the full index is requested, then one request serves the latest search", async ({
    page,
  }) => {
    const gate = Promise.withResolvers<null>();
    let requests = 0;
    await page.route("**/dashboard-data.json", async (route) => {
      requests += 1;
      await gate.promise;
      await route.continue();
    });
    const input = toolbar(page).getByRole("searchbox");
    try {
      const response = await page.goto("/dashboard");
      const html = (await response?.text()) ?? "";
      expect(Buffer.byteLength(html)).toBeLessThan(300_000);
      expect(html.match(/data-artifact-link/gu)).toHaveLength(50);
      await expect(toolbar(page)).toBeVisible();
      await page
        .getByRole("button", { name: "Preview Prefetch", exact: true })
        .click();
      await expect(page.locator(".directory-preview a")).toHaveAttribute(
        "href",
        "/artifact/prefetch"
      );
      expect(requests).toBe(0);
      await input.fill("Prefetch");
      await expect(page.locator(".directory-list output")).toHaveText(
        "Loading references…"
      );
      await input.fill("AnyDesk");
      await input.press("ArrowDown");
      await expect(page.locator(".directory-row")).toHaveCount(0);
    } finally {
      gate.resolve(null);
    }
    const first = page.locator(".directory-row a").first();
    await expect(first).toHaveAttribute("href", "/artifact/anydesk");
    await expect(first).toBeFocused();
    await input.fill("ZScaler");
    await expect(first).toHaveAttribute("href", "/artifact/zscaler");
    expect(requests).toBe(1);
  });

  test("a failed request never claims a saved list is empty and can be retried", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("dfirhub-bookmark:/artifact/anydesk", "1");
    });
    await page.route(
      "**/dashboard-data.json",
      (route) => route.fulfill({ status: 503 }),
      { times: 1 }
    );
    await page.goto("/dashboard?view=saved");
    const alert = page.locator(".directory-list").getByRole("alert");
    await expect(alert).toContainText(
      "Couldn’t load the full reference library"
    );
    await expect(page.locator(".personal-empty, .directory-row")).toHaveCount(
      0
    );
    await alert.getByRole("button", { name: "Try again" }).click();
    await page.locator('.directory-row a[href="/artifact/anydesk"]').click();
    await expect(page).toHaveURL("/artifact/anydesk");
    await navigation(page)
      .getByRole("link", { name: "Recent", exact: true })
      .click();
    await expect(page.locator(".directory-row a").first()).toHaveAttribute(
      "href",
      "/artifact/anydesk"
    );
  });
});

test("the shortcut editor resolves a bookmark outside the first page after a reload", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("dfirhub-bookmark:/artifact/anydesk", "1");
  });
  await dashboard(page);
  await page.getByRole("button", { name: "Customize" }).click();
  await page
    .getByLabel("Shortcut 1", { exact: true })
    .selectOption("/artifact/anydesk");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.reload();
  await expect(page.locator("#shortcuts a").first()).toHaveAttribute(
    "href",
    "/artifact/anydesk"
  );
});

test("a direct sorted page restores the same visible rows on Back and Forward", async ({
  page,
}) => {
  const url = "/dashboard?type=EventLog&sort=name&page=2";
  await page.goto(url);
  const current = page.locator('.directory-footer [aria-current="page"]');
  await expect(current).toHaveText("2");
  const results = page.locator(".directory-list .scroll-viewport");
  const link = results.locator(".directory-row a").nth(26);
  await link.scrollIntoViewIfNeeded();
  const href = await link.evaluate((a: HTMLAnchorElement) => a.pathname);
  const top = await results.evaluate((list) => list.scrollTop);
  expect(top).toBeGreaterThan(0);
  await link.click();
  await expect(page).toHaveURL(href);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(current).toHaveText("2");
  await expect(link).toHaveAttribute("href", href);
  await expect
    .poll(() => results.evaluate((list) => list.scrollTop))
    .toBeCloseTo(top, 0);
  await page.goForward();
  await expect(page).toHaveURL(href);
});

test("the public landing page and dashboard are separate crawlable routes", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    "https://dfirhub.com/"
  );
  const image = page.locator('meta[property="og:image"]');
  await expect(image).toHaveAttribute(
    "content",
    "https://dfirhub.com/og-image.png"
  );
  await page.getByRole("link", { name: "Open dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    "https://dfirhub.com/dashboard"
  );
  await expect(image).toHaveAttribute(
    "content",
    "https://dfirhub.com/og/pages/dashboard.png"
  );
  await expect(page.locator("#shortcuts .access-card")).toHaveCount(6);
  await expect(navigation(page).locator('a[href="/cloud"]')).toContainText(
    "Cloud"
  );
  await expect(navigation(page).locator('a[href="/linux"]')).toContainText(
    "Linux artifacts"
  );
  await expect(
    page.getByRole("link", { name: "Prefetch", exact: true })
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("activity shortcuts filter the library and can be reopened from the URL", async ({
  page,
}) => {
  await dashboard(page);
  const execution = page.getByRole("button", {
    name: "Execution",
    exact: true,
  });
  await execution.click();
  await expect(page).toHaveURL("/dashboard?activity=program-execution");
  await page.reload();
  await expect(execution).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "Did this program run?" })
  ).toBeVisible();
  await expect(page.locator(".directory-row")).toHaveCount(5);
  await page.getByRole("button", { name: "Preview Prefetch" }).click();
  await expect(page.locator(".directory-preview")).toContainText(
    "Run count and recent run times"
  );
  await page.getByRole("button", { name: "All references" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(execution).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".directory-preview")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next page" })).toBeEnabled();
});

test("activity shortcuts preserve an existing search, type and sort", async ({
  page,
}) => {
  const url = "/dashboard?q=Prefetch&type=Artifact&sort=-name";
  await page.goto(url);
  await expect(
    page.locator('.directory-list th[aria-sort="descending"]')
  ).toBeVisible();
  await page.getByRole("button", { name: "Execution", exact: true }).click();
  await expect(page.locator(".directory-row a")).toHaveAttribute(
    "href",
    "/artifact/prefetch"
  );
  await page.getByRole("button", { name: "All references" }).click();
  await expect(page).toHaveURL(url);
  await expect(toolbar(page).getByRole("searchbox")).toHaveValue("Prefetch");
  await expect(page.getByLabel("Filter by reference type")).toHaveValue(
    "Artifact"
  );
});

test("paths are previewable, and search, sort and pagination survive navigation", async ({
  page,
}) => {
  await dashboard(page);
  await page.getByRole("button", { name: "Preview UserAssist" }).click();
  await expect(page.locator(".directory-preview code")).toContainText(
    "UserAssist"
  );
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/u);
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  await expect(
    page.getByRole("columnheader", { name: "Reference", exact: true })
  ).toHaveAttribute("aria-sort", "ascending");
  await expect(page).toHaveURL("/dashboard?sort=name");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  await page.getByLabel("Filter by reference type").selectOption("EventLog");
  await page.keyboard.press("/");
  const filter = toolbar(page).getByRole("searchbox");
  await expect(filter).toBeFocused();
  await filter.fill("4624");
  await filter.press("ArrowDown");
  await expect(page.locator(".directory-row a").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".directory-preview code")).toContainText(
    "Security.evtx"
  );
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/eventlogs/security/4624");
  await page.goBack();
  await expect(filter).toHaveValue("4624");
  await expect(page.getByLabel("Filter by reference type")).toHaveValue(
    "EventLog"
  );
  await filter.fill("no-result-xxxxxxxxxxx");
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page).toHaveURL("/dashboard");
});

test("home and the library open the same secondary file, including its original spelling", async ({
  page,
}) => {
  const query = "Connection_Trace.TXT";
  const href = `/artifact/anydesk?path=${query}`;
  await page.goto("/");
  await page.locator("#home-search").fill(query);
  const home = page
    .locator("#home-search-options")
    .getByRole("option", { name: /AnyDesk/u });
  await expect(home).toHaveAttribute("href", href);
  const location = String.raw`C:\Users\%user%\AppData\Roaming\AnyDesk\connection_trace.txt`;
  await expect(home).toContainText(location);
  await dashboard(page);
  await toolbar(page).getByRole("searchbox").fill(query);
  const row = page.locator('.directory-row:has(a[title="AnyDesk"])');
  await expect(row.locator("a")).toHaveAttribute("href", href);
  await expect(row.locator("code")).toHaveText(location);
  await row.getByRole("button", { name: "Preview AnyDesk" }).click();
  const preview = page.locator(".directory-preview");
  await expect(preview.locator("code")).toHaveText(location);
  await preview.getByRole("link").click();
  await expect(page).toHaveURL(href);
  await expect(page.locator(".path-entry:visible")).toHaveCount(2);
});

test("expanded previews keep names visible and actions at the table edge across widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await dashboard(page);
  const table = page.locator(".directory-list table");
  await table.getByRole("button", { name: "Preview Amcache" }).click();
  await expect(table.getByRole("link", { name: "Open Amcache" })).toBeVisible();

  const checkTableAtWidth = async (width: number, columns: number) => {
    await page.setViewportSize({ width, height: 844 });
    await expect(table.getByRole("columnheader")).toHaveCount(columns);
    const layout = await table.evaluate((element) => {
      const right = element.getBoundingClientRect().right;
      const viewport = element.closest(".scroll-viewport");
      const names = element.querySelectorAll(".col-name a > span");
      const ends = element.querySelectorAll("tr > :last-child");
      return {
        fitsHorizontally: viewport?.scrollWidth === viewport?.clientWidth,
        namesVisible:
          names.length > 0 && [...names].every((name) => name.clientWidth > 0),
        rowsFullWidth: [...ends].every(
          (cell) => Math.abs(cell.getBoundingClientRect().right - right) < 1
        ),
      };
    });
    expect(layout, `Expanded reference table at ${width}px`).toEqual({
      fitsHorizontally: true,
      namesVisible: true,
      rowsFullWidth: true,
    });
  };
  await checkTableAtWidth(390, 2);
  await checkTableAtWidth(320, 2);
  await checkTableAtWidth(480, 2);
  await checkTableAtWidth(800, 4);
  await checkTableAtWidth(1280, 5);
  await checkTableAtWidth(390, 2);
  await table.getByRole("button", { name: "Save Amcache" }).click();
  await expect(
    table.getByRole("button", { name: "Remove bookmark Amcache" })
  ).toHaveAttribute("aria-pressed", "true");
  await table.locator(".directory-row a[title=Amcache]").press("ArrowLeft");
  await expect(table.locator(".directory-preview")).toHaveCount(0);
});

test("bookmark and pin a reference, open it from Saved and clear history independently", async ({
  page,
}) => {
  await dashboard(page);
  await page.getByRole("radio", { name: "Light theme" }).check();
  await expect(page.locator("html")).toHaveClass(/light/u);
  await page
    .getByRole("button", { name: "Save Prefetch", exact: true })
    .click();
  await page.getByRole("button", { name: "Customize" }).click();
  await page
    .getByLabel("Shortcut 1", { exact: true })
    .selectOption("/artifact/prefetch");
  await page.getByRole("button", { name: "Apply" }).click();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Light theme" })).toBeChecked();
  await expect(page.locator(".access-card").first()).toHaveAttribute(
    "href",
    "/artifact/prefetch"
  );
  await navigation(page)
    .getByRole("link", { name: "Saved", exact: true })
    .click();
  await expect(page.locator(".directory-row")).toHaveCount(1);
  await page.locator(".directory-row a").click();
  await expect(
    page.getByRole("button", { name: "Remove saved reference" })
  ).toHaveAttribute("aria-pressed", "true");
  await navigation(page)
    .getByRole("link", { name: "Recent", exact: true })
    .click();
  await expect(page.locator(".directory-row").first()).toContainText(
    "Prefetch"
  );
  await page.getByRole("button", { name: "Clear history" }).click();
  await expect(page.locator(".directory-row")).toHaveCount(0);
  await navigation(page)
    .getByRole("link", { name: "Saved", exact: true })
    .click();
  await page.getByRole("button", { name: "Remove bookmark Prefetch" }).click();
  await expect(page.locator(".directory-row")).toHaveCount(0);
  await expect(
    page.locator('.access-card[href="/artifact/prefetch"]')
  ).toHaveCount(0);
  await expect(page.locator("#shortcuts")).toHaveCount(0);
  await navigation(page).getByRole("link", { name: "Dashboard" }).click();
  await expect(page.locator("#shortcuts .access-card")).toHaveCount(6);
  await expect(
    page.locator('#shortcuts [href="/artifact/prefetch"]')
  ).toHaveCount(0);
});

test("recent sidebar links stay visible across dashboard views until history is cleared", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.goto("/linux/ssh-logins");
  const nav = navigation(page);
  const shortcut = nav.getByRole("link", { name: "SSH authentication" });
  const checkView = async (name: string) => {
    const view = nav.getByRole("link", { name, exact: true });
    await view.click();
    await expect(view).toHaveAttribute("aria-current", "page");
    await expect(shortcut).toBeVisible();
  };
  await checkView("Dashboard");
  await checkView("Saved");
  await checkView("Recent");
  await page.getByRole("button", { name: "Clear history" }).click();
  await expect(shortcut).toBeHidden();
  await expect(
    nav.getByRole("heading", { name: "Recently viewed" })
  ).toBeHidden();
});

test("library shortcuts follow catalog filters, including back and reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1180, height: 720 });
  await dashboard(page);
  const nav = navigation(page);
  const toggle = nav.locator('[data-source="kubernetes"] summary');
  await toggle.press("Enter");
  await expect(toggle.locator("..")).toHaveAttribute("open", "");
  await expect(page).toHaveURL("/dashboard");
  const workloads = nav.getByRole("link", { name: "Workloads" });
  await workloads.click();
  await expect(page).toHaveURL("/kubernetes?category=workloads");
  await expect(workloads).toHaveAttribute("aria-current", "page");
  await expect(
    nav.getByRole("link", { name: "Sigma converter" })
  ).toBeInViewport({ ratio: 1 });
  const category = page.getByLabel("Filter by category");
  await expect(category).toHaveValue("workloads");
  await expect(workloads.locator("img")).toHaveAttribute(
    "src",
    "/categories/task-list.svg"
  );
  await expect(workloads.locator(".nav-total")).toHaveText(
    String(
      await page.locator("[data-catalog-rows] [data-artifact-link]").count()
    )
  );
  const branches = () =>
    nav.locator("details[open] .nav-children a").evaluateAll((links) =>
      links.map((link) => ({
        curve: getComputedStyle(link, "::before").borderBottomColor,
        stem: getComputedStyle(link, "::after").borderLeftColor,
      }))
    );
  const [first, middle, last] = await branches();
  expect(first.stem).toBe(middle.curve);
  expect(middle.stem).toBe(last.curve);
  expect(first.stem).not.toBe(middle.stem);
  await category.selectOption("node-logs");
  await expect(nav.getByRole("link", { name: "Node logs" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  const path = await branches();
  expect(path[0].stem).toBe(path[2].curve);
  expect(path[1].stem).toBe(path[2].curve);
  expect(path[1].curve).toBe(first.curve);
  await page.goBack();
  await expect(workloads).toHaveAttribute("aria-current", "page");
  await page.locator("[data-reset]").click();
  await expect(nav.getByRole("link", { name: "Kubernetes" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  await toggle.click();
  await expect(workloads).toBeHidden();
  await nav.getByRole("link", { name: "Registry", exact: true }).click();
  await expect(page).toHaveURL("/registry");
  const registry = nav.locator('[data-source="registry"] .nav-children');
  const categories = await category
    .locator("option[value]:not([value=''])")
    .evaluateAll((options) =>
      options.map((option) => option.getAttribute("data-label"))
    );
  expect(await registry.locator(".nav-child-name").allTextContents()).toEqual(
    categories
  );
  await category.selectOption("volume-shadow-copies");
  const shadowCopies = registry.getByRole("link", {
    name: "Volume Shadow Copies",
  });
  await expect(shadowCopies).toHaveAttribute("aria-current", "page");
  await expect(shadowCopies).toBeInViewport({ ratio: 1 });
  await category.selectOption("");
  await expect(shadowCopies).not.toHaveAttribute("aria-current");
  await expect(registry.getByRole("link")).toHaveCount(categories.length);
});

test("an active library keeps its color and shortcuts across the rail and drawer", async ({
  page,
}) => {
  await page.goto("/kubernetes/pod-status");
  const nav = navigation(page);
  const child = nav.getByRole("link", { name: "Workloads" });
  await expect(child).toHaveAttribute("aria-current", "location");
  const active = nav.locator(".nav-entry[data-active]");
  const tint = await active.evaluate(
    (node) => getComputedStyle(node).backgroundColor
  );
  await page.locator(".resize-rail").click();
  await expect(child).toBeHidden();
  await expect(active).toHaveCSS("background-color", tint);
  await expect(
    nav.locator(".nav-entry[data-active] + details summary")
  ).toBeHidden();
  await nav.getByRole("link", { name: "Cloud", exact: true }).click();
  await expect(page).toHaveURL("/cloud");
  await expect(active).not.toHaveCSS("background-color", tint);
  await page.setViewportSize({ width: 390, height: 770 });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await nav.locator('[data-source="artifacts"] summary').click();
  await nav.getByRole("link", { name: "Apps", exact: true }).click();
  await expect(page).toHaveURL("/category/apps");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(
    nav.getByRole("link", { name: "Apps", exact: true })
  ).toHaveAttribute("aria-current", "page");
});

test.describe("mobile menu", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("the footer stays in view while scrolling an expanded library and recent items", async ({
    page,
  }) => {
    await page.goto("/linux/ssh-logins");
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation menu" }).tap();
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    const converter = drawer.getByRole("link", { name: "Sigma converter" });
    const github = drawer.getByRole("link", { name: /DFIRHub on GitHub/u });
    const recent = drawer.getByRole("link", { name: "SSH authentication" });
    const close = drawer.getByRole("button", { name: "Close navigation menu" });
    await expect(github).toBeInViewport({ ratio: 1 });
    await drawer.locator('[data-source="linux"] summary').tap();
    const checkFooter = async (width: number, height: number) => {
      await page.setViewportSize({ width, height });
      await expect(converter).toBeInViewport({ ratio: 1 });
      await expect(github).toBeInViewport({ ratio: 1 });
      await recent.scrollIntoViewIfNeeded();
      await expect(recent).toBeInViewport({ ratio: 1 });
      await expect(close).toBeInViewport({ ratio: 1 });
      await expect(github).toBeInViewport({ ratio: 1 });
    };
    await checkFooter(393, 738);
    await checkFooter(320, 560);
    await checkFooter(667, 320);
    await converter.tap();
    await expect(page).toHaveURL("/converter");
  });

  test("the logo has a focus ring for keyboard navigation and stays clear on tap", async ({
    page,
  }) => {
    await page.goto("/linux?category=network-services");
    const menu = page.getByRole("button", { name: "Open navigation menu" });
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    const logo = drawer.getByRole("link", { name: "DFIRHub home" });

    await page.keyboard.press("Tab");
    await menu.press("Enter");
    await expect(logo).toBeFocused();
    await expect(logo).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    await menu.tap();
    await expect(logo).toBeVisible();
    await expect(logo).toHaveCSS("outline-style", "none");
    await logo.tap();
    await expect(page).toHaveURL("/");
  });
});

test("the rail and quick access remember their width and visibility", async ({
  page,
}) => {
  await dashboard(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.getByRole("button", { name: "Quick access" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" })
  ).toBeVisible();
  await expect(page.locator("#shortcuts")).toBeHidden();
  await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
  await expect(page.getByRole("dialog")).toContainText("Go to dashboard");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.setViewportSize({ width: 320, height: 560 });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await navigation(page)
    .getByRole("link", { name: "Registry", exact: true })
    .click();
  await expect(page).toHaveURL("/registry");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("g");
  await page.keyboard.press("d");
  await expect(page).toHaveURL("/dashboard");
  await expect(toolbar(page)).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth)
  ).toBeLessThanOrEqual(320);
});

test("phone navigation keeps saved and recent references one tap away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await dashboard(page);
  const views = page.getByRole("navigation", { name: "Library views" });
  await page
    .getByRole("button", { name: "Save Prefetch", exact: true })
    .click();
  await views.getByRole("link", { name: "Saved" }).click();
  await expect(page.locator(".directory-row")).toHaveCount(1);
  await views.getByRole("link", { name: "Recent" }).click();
  await expect(page.locator("#directory-title")).toContainText(
    "Recently viewed"
  );
  await views.getByRole("link", { name: "Library" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(views).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page.getByRole("radio", { name: "Light theme" }).check();
  await expect(page.locator("html")).toHaveClass(/light/u);
});

test("storage restrictions leave filtering and links available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await dashboard(page);
  await page
    .getByRole("button", { name: "Save Prefetch", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("storage unavailable");
  await page.getByRole("radio", { name: "Light theme" }).check();
  await expect(page.locator("html")).toHaveClass(/light/u);
  await toolbar(page).getByRole("searchbox").fill("*.pf");
  await expect(page.locator(".directory-row a").first()).toHaveAttribute(
    "href",
    "/artifact/prefetch"
  );
});

test.describe("static navigation", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 680 } });

  test("reference pages remain linked from a narrow screen without JavaScript", async ({
    page,
  }) => {
    await page.goto("/artifact/prefetch");
    const nav = navigation(page);
    await expect(nav.getByRole("link", { name: "Event logs" })).toBeVisible();
    await nav.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL("/dashboard");
    await expect(
      page.locator('.directory-row a[href="/artifact/prefetch"]')
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Customize" })).toBeHidden();
  });

  test("a personal URL explains the public first page and links to complete catalogs", async ({
    page,
  }) => {
    await page.goto("/dashboard?view=recent");
    await expect(page.locator(".directory-row a")).toHaveCount(50);
    await expect(
      page.getByText(/Turn on JavaScript.*Saved.*Recent/u)
    ).toBeVisible();
    await expect(page.locator(".directory").getByRole("button")).toHaveCount(0);
    const catalogs = page.getByRole("navigation", {
      name: "All reference catalogs",
    });
    await expect(catalogs.getByRole("link")).toHaveCount(9);
    await catalogs.getByRole("link", { name: "Linux artifacts" }).click();
    await expect(page).toHaveURL("/linux");
  });
});

test("home search opens events and finds collections by name", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.locator("#home-search");
  await expect(search).toBeVisible();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("KapeTriage");
  const results = page.locator("#home-search-options").getByRole("option");
  await expect(results.first()).toHaveAttribute("href", "/artifact/kapetriage");
  await search.fill("4624");
  await expect(results.first()).toHaveAttribute(
    "href",
    "/eventlogs/security/4624"
  );
  await search.press("ArrowDown");
  await expect(results.first()).toHaveAttribute("aria-selected", "true");
  await search.press("Enter");
  await expect(page).toHaveURL("/eventlogs/security/4624");
});

test("follow container evidence to a pod and revisit both saved references", async ({
  page,
}) => {
  await dashboard(page);
  await navigation(page)
    .getByRole("link", { name: "Containers", exact: true })
    .click();
  await page.locator("#containers-search").fill("crictl");
  await page
    .locator('[data-results="containers"] a[href="/containers/cri-inventory"]')
    .click();
  await page
    .getByRole("button", { name: "Save reference", exact: true })
    .click();
  await page.locator('main a[href="/kubernetes/pod-status"]').click();
  await expect(page.locator("main h1")).toHaveText("Pod status");
  await page
    .getByRole("button", { name: "Save reference", exact: true })
    .click();
  await navigation(page)
    .getByRole("link", { name: "Saved", exact: true })
    .click();
  await expect(page.locator(".directory-row")).toHaveCount(2);
  await page.getByLabel("Filter by reference type").selectOption("Kubernetes");
  await expect(page.locator(".directory-row")).toHaveText([/Pod status/u]);
});

test("follow cloud evidence to a cluster and return to a saved cloud record", async ({
  page,
}) => {
  await dashboard(page);
  await navigation(page)
    .getByRole("link", { name: "Cloud", exact: true })
    .click();
  await expect(page).toHaveURL("/cloud");
  await page.getByLabel("Filter by provider").selectOption("aws");
  await page.getByLabel("Filter by category").selectOption("workloads");
  await page.locator('[data-results] a[href="/cloud/aws-eks"]').click();
  await page
    .getByRole("button", { name: "Save reference", exact: true })
    .click();
  await page.locator('main a[href="/kubernetes/api-audit"]').click();
  await expect(page.locator('main a[href="/cloud/aws-eks"]')).toBeVisible();
  await navigation(page)
    .getByRole("link", { name: "Saved", exact: true })
    .click();
  await page.getByLabel("Filter by reference type").selectOption("Cloud");
  await page.locator('.directory-row a[href="/cloud/aws-eks"]').first().click();
  await expect(page).toHaveURL("/cloud/aws-eks");
  await page.getByRole("link", { name: "AWS", exact: true }).click();
  await expect(page).toHaveURL("/cloud?provider=aws");
});
