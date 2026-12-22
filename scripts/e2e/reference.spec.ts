import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// Keep copy tests isolated from the machine clipboard and from parallel tests.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        readText: () => Promise.resolve(copied),
        writeText: (text: string) => {
          copied = text;
          return Promise.resolve();
        },
      },
    });
  });
});

function clipboard(page: Page) {
  return page.evaluate(() => navigator.clipboard.readText());
}

async function jump(page: Page, name: string) {
  await page.getByRole("button", { name: "On this page" }).click();
  const outline = page.getByRole("navigation", { name: "On this page" });
  await outline.getByRole("link", { name, exact: true }).click();
  await expect(outline).toBeHidden();
  await expect(page.locator("h2:target")).toBeInViewport();
}

test("global search dismisses the outline and restores keyboard focus", async ({
  page,
}) => {
  await page.goto("/artifact/prefetch");
  await page
    .locator("astro-island:not([ssr]) [data-search-trigger]")
    .first()
    .waitFor({ state: "attached" });
  const trigger = page.getByRole("button", { name: "On this page" });
  await trigger.press("Enter");
  await page.keyboard.press("ArrowDown");
  const outline = page.getByRole("navigation", { name: "On this page" });
  await expect(outline.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(outline.getByRole("link").last()).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  // The dialog also hides background elements from the accessibility tree.
  // Verify that the popover has actually left the browser's top layer.
  await expect(page.locator("#reference-outline")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("collection filters reveal matching paths and copy only those paths", async ({
  page,
}) => {
  await page.goto("/artifact/kapetriage");
  const paths = page.locator("astro-island:not([ssr])").getByRole("region", {
    name: /Paths on disk/u,
  });
  const script = page.locator("astro-island:not([ssr]) #command-output pre");
  await script.focus();
  await expect(script).toBeFocused();
  await script.press("PageDown");
  await expect
    .poll(() => script.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  const filter = paths.getByRole("searchbox", { name: "Filter paths" });
  await filter.fill("Prefetch");
  const rows = page.getByRole("button", { name: /^Copy path:/u });
  await expect(rows.first()).toBeVisible();
  const matching = await rows.locator("code").allTextContents();
  const copy = paths.getByRole("button", {
    name: "Copy matching paths to clipboard",
  });
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(matching.join("\n"));
  await filter.fill("no-such-dfirhub-path");
  await expect(copy).toBeDisabled();
  await paths.getByRole("button", { name: "Clear" }).click();
  await expect(filter).toHaveValue("");
  await expect(
    paths.getByRole("button", { name: "Copy all paths to clipboard" })
  ).toBeEnabled();
});

test("registry filters copy each matching key once", async ({ page }) => {
  await page.goto("/registry/windows-defender");
  const filter = page.getByRole("searchbox", {
    name: "Filter keys and values",
  });
  await filter.fill("SpyNet");
  const keys = page.getByRole("button", { name: /^Copy key path:/u });
  await expect(keys.first()).toBeVisible();
  const unique = new Set(await keys.locator("code").allTextContents());
  const copy = page.getByRole("button", {
    name: "Copy matching key paths to clipboard",
  });
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe([...unique].join("\n"));
  await filter.fill("no-such-dfirhub-key");
  await expect(copy).toBeDisabled();
});

test("event field search includes collapsed rows and restores the disclosure", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/eventlogs/security/4624");
  const more = page.locator("[data-other-fields]");
  const field = more.locator("[data-copy-kind=field]").last();
  await expect(field).toBeHidden();
  const name = (await field.textContent())?.trim() ?? "";
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  await filter.fill(name);
  await field.click();
  await expect.poll(() => clipboard(page)).toBe(name);
  await filter.clear();
  await expect(field).toBeHidden();

  const value = page.getByText(/^RemoteInteractive:/u);
  await expect(value).toBeHidden();
  await filter.fill("RemoteInteractive");
  await expect(value).toBeVisible();
  await filter.clear();
  await expect(value).toBeHidden();

  await jump(page, "Sample event");
  const wrap = page.getByLabel("Wrap lines");
  await wrap.uncheck();
  await expect(page.locator(".event-xml code")).toHaveCSS("white-space", "pre");
  await wrap.check();
  await expect(page.locator(".event-xml code")).toHaveCSS(
    "white-space",
    "pre-wrap"
  );
});

test("the outline opens collection scripts and the active query copies separately", async ({
  page,
}) => {
  await page.goto("/artifact/prefetch");
  await jump(page, "Collection scripts");
  await page.locator("astro-island:not([ssr]) #source-input").fill("E:");
  await page.getByRole("button", { name: "Copy command", exact: true }).click();
  await expect.poll(() => clipboard(page)).toContain("E:");
  await jump(page, "Artifact query");
  // Move through adjacent options. Native radio groups don't wrap in WebKit.
  const nextMethod = async (name: string) => {
    const method = page.getByRole("radio", { name, exact: true });
    await expect(method).toBeChecked();
    await method.press("ArrowRight");
  };
  await nextMethod("Live");
  await nextMethod("Offline");
  await nextMethod("Robocopy");
  await expect(page.getByRole("radio", { name: "Verify" })).toBeChecked();
  await page.getByRole("button", { name: "Copy command to clipboard" }).click();
  await expect.poll(() => clipboard(page)).toContain("Get-FileHash");
});

for (const [url, pattern] of [
  ["/artifact/prefetch", /Get-ChildItem/u],
  ["/registry/userassist", /Get-(?:ChildItem|ItemProperty|Item)/u],
  ["/eventlogs/security/4624", /Get-WinEvent/u],
] as const) {
  test(`${url} opens on PowerShell and copies the visible method`, async ({
    page,
  }) => {
    await page.goto(url);
    const query = page.locator(".query-result:visible");
    await expect(query.locator("pre")).toContainText(pattern);
    await query
      .getByRole("button", { name: "Copy command to clipboard" })
      .click();
    await expect.poll(() => clipboard(page)).toMatch(pattern);
    await expect(page.locator("main")).not.toContainText(
      /kape\.exe|--[tm]source|--[tm]dest/iu
    );
  });
}
