import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

async function openSearch(page: Page, sigma = false) {
  await page.goto(sigma ? "/converter" : "/");
  const trigger = (
    sigma ? page.locator("astro-island:not([ssr])") : page
  ).getByRole("button", {
    name: sigma ? "Search SigmaHQ rules" : "Open search dialog",
  });
  await trigger.focus();
  await page.keyboard.press(sigma ? "Control+Shift+k" : "Control+k");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("combobox").first();
  await expect(input).toBeFocused();
  const list = dialog.getByRole("listbox");
  const selected = list.getByRole("option", { selected: true });
  return { dialog, input, list, selected, trigger };
}

test("Quick find loads on demand and keeps early typing in the same dialog", async ({
  page,
}) => {
  const gate = Promise.withResolvers<null>();
  let requested = false;
  await page.route("**/_astro/Search.*.js", async (route) => {
    requested = true;
    await gate.promise;
    await route.continue();
  });
  const trigger = page.getByRole("button", { name: "Open search dialog" });
  const dialog = page.getByRole("dialog", { name: "Search DFIRHub" });
  try {
    await page.goto("/eventlogs/system/20003");
    await expect(page.locator("astro-island")).toHaveCount(0);
    expect(requested).toBe(false);
    await trigger.click();
    await expect.poll(() => requested).toBe(true);
    await expect(dialog.getByRole("textbox")).toBeFocused();
    await dialog.getByRole("textbox").fill("discard me");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await trigger.press("Control+k");
    const field = dialog.getByRole("textbox");
    await expect(field).toHaveValue("");
    await field.fill("Prefetch");
  } finally {
    gate.resolve(null);
  }
  const input = dialog.getByRole("combobox").first();
  await expect(input).toHaveValue("Prefetch");
  await expect(input).toBeFocused();
  await expect(
    dialog.getByRole("option", { name: /Prefetch/u }).first()
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("dismissing Quick find before its code arrives does not reopen it", async ({
  page,
}) => {
  const gate = Promise.withResolvers<null>();
  await page.route("**/_astro/Search.*.js", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Open search dialog" });
  const loaded = page.waitForResponse("**/_astro/Search.*.js");
  try {
    await trigger.press("Control+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toBeHidden();
  } finally {
    gate.resolve(null);
  }
  await (await loaded).finished();
  await expect(trigger).toBeFocused();
  await expect(page.locator("#quick-find form input")).toHaveValue("");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a missing Quick find chunk leaves a working catalog search", async ({
  page,
}) => {
  await page.route("**/_astro/Search.*.js", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Open search dialog" }).click();
  const field = page.getByPlaceholder("Search Windows artifacts");
  await field.fill("Prefetch");
  await field.press("Enter");
  await expect(page).toHaveURL("/artifacts?q=Prefetch");
  await expect(page.locator("#artifacts-search")).toHaveValue("Prefetch");
});

test("Quick find keeps focus in the search field while navigating and returns it on dismissal", async ({
  page,
}) => {
  const { dialog, input, list, trigger } = await openSearch(page);
  const options = list.getByRole("option");
  await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await input.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(options.last()).toBeInViewport({ ratio: 1 });
  await input.press("ArrowDown");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(options.first()).toBeInViewport({ ratio: 1 });
  await input.press("Alt+ArrowDown");
  await expect(
    list.getByRole("group", { name: "Go to" }).getByRole("option").first()
  ).toHaveAttribute("aria-selected", "true");
  await input.press("Home");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(input).toBeFocused();

  const clear = dialog.getByRole("button", { name: "Clear search" });
  await expect(clear).toBeHidden();
  await input.fill("Chrome");
  await clear.click();
  await expect(input).toHaveValue("");
  await expect(clear).toBeHidden();
  await input.press("Control+k");
  await expect(trigger).toBeFocused();
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
  await trigger.press("Enter");
  await dialog.getByRole("button", { name: "Esc to close search" }).click();
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  await expect(input).toBeFocused();
  await page.mouse.click(2, 2);
  await expect(trigger).toBeFocused();
});

for (const [platform, modifier] of [
  ["Macintosh; Intel Mac OS X 10_15_7", "Meta"],
  ["Windows NT 10.0; Win64; x64", "Control"],
] as const) {
  test(`Quick find shows the keyboard shortcut on ${platform}`, async ({
    page,
  }) => {
    await page.addInitScript((os) => {
      Object.defineProperty(navigator, "userAgent", {
        value: navigator.userAgent.replace(/\([^)]*\)/u, `(${os})`),
      });
    }, platform);
    const checkShortcut = async (path: string) => {
      await page.goto(path);
      const trigger = page.locator("[data-search-trigger]");
      const cap = trigger.locator("kbd");
      const key =
        modifier === "Meta" ? cap.locator("svg") : cap.getByText("Ctrl");
      await expect(key).toBeVisible();
      await expect(cap.getByText("K", { exact: true })).toBeVisible();
      await expect(cap).toHaveCSS("font-size", "12px");
      expect((await key.boundingBox())?.height).toBeGreaterThanOrEqual(12);
      expect(await cap.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
        true
      );

      await trigger.press(`${modifier}+k`);
      const dialog = page.getByRole("dialog", { name: "Search DFIRHub" });
      await expect(dialog.getByRole("combobox").first()).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    };
    await checkShortcut("/");
    await checkShortcut("/dashboard");
  });
}

test("quick find shows distinct recent, saved and suggested references in the selected library", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "dfirhub-recent-artifacts",
      JSON.stringify([
        {
          title: "Prefetch",
          kind: "Artifact",
          category: "Windows",
          url: "/artifact/prefetch",
        },
        {
          title: "Chrome",
          kind: "Artifact",
          category: "Browsers",
          url: "/artifact/chrome",
        },
      ])
    );
    for (const url of [
      "/artifact/chrome",
      "/artifact/anydesk",
      "/registry/userassist",
    ]) {
      localStorage.setItem(`dfirhub-bookmark:${url}`, "1");
    }
  });
  const { dialog, input, list, selected } = await openSearch(page);
  await dialog.getByRole("button", { name: "Artifacts", exact: true }).click();
  await expect(list.getByRole("group", { name: "Recent" })).toContainText(
    "Prefetch"
  );
  const saved = list.getByRole("group", { name: "Saved" }).getByRole("option");
  await expect(saved).toHaveCount(2);
  await expect(saved.nth(1)).toContainText("AnyDesk");
  await expect(list.getByRole("option", { name: /Chrome/u })).toHaveCount(1);
  await expect(list).not.toContainText("UserAssist");
  const picks = list
    .getByRole("group", { name: "Suggested" })
    .getByRole("option");
  await expect(picks).toHaveCount(6);
  await expect(picks.first()).toContainText("Amcache");
  await expect(selected).toContainText("Prefetch");
  await input.press("ArrowDown");
  await expect(selected).toContainText("Chrome");
  await input.press("ArrowDown");
  await expect(selected).toContainText("AnyDesk");
  await input.press("ArrowDown");
  await expect(selected).toContainText("Amcache");
  await input.press("Control+s");
  await expect(
    dialog.getByRole("button", { name: "Remove saved reference" })
  ).toBeVisible();
  await expect(selected).toContainText("Amcache");
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    await selected.evaluate((item) => item.id)
  );
  await input.press("Enter");
  await expect(page).toHaveURL("/artifact/amcache");
});

test("a slow saved reference never blocks suggestions or steals the keyboard selection", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("dfirhub-bookmark:/artifact/anydesk", "1")
  );
  const gate = Promise.withResolvers<null>();
  await page.route("**/quick-find/artifact.json", async (route) => {
    await gate.promise;
    await route.continue();
  });
  const { input, list, selected } = await openSearch(page);
  try {
    await expect(selected).toContainText("Prefetch");
    await input.press("ArrowDown");
    await expect(selected).toContainText("UserAssist");
  } finally {
    gate.resolve(null);
  }
  await expect(list.getByRole("group", { name: "Saved" })).toContainText(
    "AnyDesk"
  );
  await expect(selected).toContainText("UserAssist");
});

test("on a phone a fresh library selects its first suggestion and shows the matching preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 640 });
  const { dialog, input, list, selected } = await openSearch(page);
  const picks = list
    .getByRole("group", { name: "Suggested" })
    .getByRole("option");
  await expect(picks).toHaveCount(9);
  await expect(selected).toContainText("Prefetch");
  await input.press("End");
  await dialog.getByRole("button", { name: "Kubernetes", exact: true }).click();
  await expect(picks).toHaveCount(6);
  await expect(selected).toContainText("Pod status");
  await expect(list.getByText("Suggested", { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await dialog.getByRole("button", { name: "Show preview" }).click();
  const preview = dialog.getByRole("region", { name: "Reference details" });
  await expect(preview.getByRole("heading")).toHaveText("Pod status");
  await dialog.getByRole("button", { name: "Next result" }).click();
  await expect(preview.getByRole("heading")).toHaveText("API audit logs");
  await dialog.getByRole("button", { name: "Back to results" }).click();
  await expect(selected).toContainText("API audit logs");
  await expect(selected).toBeInViewport();
});

test("keyboard help on the landing page stays closed while typing in search", async ({
  page,
}) => {
  const { input, dialog, trigger } = await openSearch(page);
  const help = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await input.press("?");
  await expect(input).toHaveValue("?");
  await expect(help).toBeHidden();
  await input.press("Escape");
  await expect(dialog).toBeHidden();
  await trigger.press("?");
  await expect(help).toBeVisible();
  await page.keyboard.press("?");
  await expect(help).toBeHidden();
});

test("filter results, recover from an empty category and reopen a recent item", async ({
  page,
}) => {
  const { dialog, input, selected, trigger } = await openSearch(page);
  await input.fill("prefetch");
  await expect(selected).toContainText("*.pf");
  await dialog.getByLabel("Filter by category").selectOption("Compound");
  await expect(selected).toContainText("Collection");
  await input.fill("4624");
  await dialog.getByRole("button", { name: "Search all categories" }).click();
  await expect(selected).toContainText("Event ID 4624");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/eventlogs\/security\/4624$/u);
  await trigger.click();
  await expect(dialog.getByText("Recent")).toBeVisible();
  await expect(selected).toContainText("Event ID 4624");
});

test.describe("Sigma index loading", () => {
  // The delayed request must reach Playwright's route handler in every engine.
  test.use({ serviceWorkers: "block" });

  test("Sigma keeps input during loading and previews the selected rule", async ({
    page,
  }) => {
    const index = Promise.withResolvers<Route>();
    await page.route("**/sigma-rules/index.json", (route) =>
      index.resolve(route)
    );
    const { dialog, input, list, selected, trigger } = await openSearch(
      page,
      true
    );
    await input.fill("PowerShell");
    await expect(dialog.getByText("Loading SigmaHQ rules…")).toBeVisible();
    await (await index.promise).continue();
    const second = list.getByRole("option").nth(1);
    await expect(second).toBeVisible();
    await input.press("ArrowDown");
    await expect(second).toHaveAttribute("aria-selected", "true");
    await expect(input).toHaveAttribute(
      "aria-activedescendant",
      await second.evaluate((element) => element.id)
    );
    const title = await dialog
      .getByRole("region", { name: "Rule details" })
      .getByRole("heading")
      .evaluate((element) => element.textContent);
    await expect(selected).toContainText(title);
    await input.press("Escape");
    await expect(trigger).toBeFocused();
  });
});

test("a narrow screen keeps the selected rule in view when the list wraps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 500 });
  const { dialog, input, list, selected } = await openSearch(page, true);
  await input.fill("zzzznomatchzzzz");
  await expect(selected).toContainText("PowerShell");
  await input.press("Enter");
  await expect(input).toHaveValue("PowerShell");
  await input.press("ArrowUp");
  await expect(list.getByRole("option").last()).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await expect(selected).toBeInViewport();
  await expect(
    dialog.getByRole("region", { name: "Rule details" })
  ).toBeHidden();
});

for (const width of [1440, 320]) {
  test(`search keeps the list in place and locks stale actions while typing at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const { dialog, input, list, selected } = await openSearch(page);
    await input.fill("Chrome");
    await expect(selected).toContainText("Chrome");
    await expect(list).toHaveAttribute("aria-busy", "false");
    await page.evaluate(() => document.fonts.ready);
    // Sample the busy render itself. It may be gone by the next Playwright poll.
    const snapshots = await dialog.evaluateHandle((root) => {
      const results = root.querySelector<HTMLElement>('[role="listbox"]');
      if (!results) {
        throw new Error("Missing search results");
      }
      const geometry = () => {
        const {
          top,
          left,
          height,
          width: listWidth,
        } = results.getBoundingClientRect();
        return { top, left, height, listWidth };
      };
      const before = geometry();
      const observer = new MutationObserver(() => {
        if (results.getAttribute("aria-busy") === "true") {
          observer.disconnect();
          capture.push({
            list: geometry(),
            locked: Boolean(root.querySelector(".command-inspector[inert]")),
            copyDisabled: Boolean(
              root.querySelector(".copy-reference:disabled")
            ),
          });
        }
      });
      const capture: {
        list: typeof before;
        locked: boolean;
        copyDisabled: boolean;
      }[] = [];
      observer.observe(results, {
        attributes: true,
        attributeFilter: ["aria-busy"],
      });
      return () => ({ before, capture, after: geometry() });
    });
    await input.fill("Prefetch");
    await expect(selected).toContainText("*.pf");
    await expect(list).toHaveAttribute("aria-busy", "false");
    const { before, capture, after } = await snapshots.evaluate((read) =>
      read()
    );
    expect(capture).toEqual([
      { list: before, locked: true, copyDisabled: true },
    ]);
    expect(after).toEqual(before);
    await expect(dialog.locator(".copy-reference")).toBeEnabled();
  });
}

test("a filename search previews and opens the matching locations while saving the canonical reference", async ({
  page,
}) => {
  const { dialog, input } = await openSearch(page);
  const query = "Connection_Trace.txt";
  await input.fill(query);
  const preview = dialog.getByRole("region", { name: "Reference details" });
  await expect(preview.getByRole("heading")).toHaveText("AnyDesk");
  const location = String.raw`C:\Users\%user%\AppData\Roaming\AnyDesk\connection_trace.txt`;
  await expect(preview.locator("code")).toHaveText(location);
  await expect(dialog.locator(".copy-reference")).toHaveAttribute(
    "title",
    location
  );
  await input.press("Control+s");
  await expect(
    preview.getByRole("button", { name: "Remove saved reference" })
  ).toBeVisible();
  await input.press("Enter");
  await expect(page).toHaveURL(`/artifact/anydesk?path=${query}`);
  await expect(page.locator(".path-entry:visible")).toHaveCount(2);
  await page.goto("/dashboard?view=saved");
  const saved = page.getByRole("table").getByRole("link");
  await expect(saved).toHaveCount(1);
  await expect(saved).toHaveAttribute("href", "/artifact/anydesk");
});

test("global search previews and bookmarks a reference without navigating", async ({
  page,
}) => {
  const { dialog, input, selected } = await openSearch(page);
  await input.fill("Chrome");
  const preview = dialog.getByRole("region", { name: "Reference details" });
  await expect(preview.getByRole("heading")).toHaveText("Chrome");
  await expect(selected.locator("img")).toHaveAttribute(
    "src",
    /^\/apps\/chrome\.[\w-]{12}\.48\.webp$/u
  );
  await expect(preview.locator("code")).toContainText("Chrome");
  await input.press("Control+s");
  const saved = preview.getByRole("button", { name: "Remove saved reference" });
  await expect(saved).toHaveAttribute("aria-pressed", "true");
  await input.press("ArrowDown");
  await expect(preview.getByRole("heading")).not.toHaveText("Chrome");
  await input.press("ArrowUp");
  await saved.click();
  await expect(
    preview.getByRole("button", { name: "Save reference" })
  ).toHaveAttribute("aria-pressed", "false");
  await input.fill("converter");
  await expect(preview.getByRole("heading")).toHaveText("Sigma converter");
  await input.press("Escape");
  await expect(page).toHaveURL("/");
});

test("SigmaHQ filters, previews and pages through matches on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  const { dialog, input, list, selected } = await openSearch(page, true);
  await dialog.getByLabel("Platform", { exact: true }).selectOption("windows");
  await dialog.getByLabel("Severity", { exact: true }).selectOption("high");
  await expect(selected).toContainText("windows");
  await expect(selected).toContainText("high");
  const second = list.getByRole("option").nth(1);
  const title = await second.locator("[title]").first().getAttribute("title");
  await second.click();
  const preview = dialog.getByRole("region", { name: "Rule details" });
  await expect(preview.getByRole("heading")).toHaveText(title ?? "");
  await dialog.getByRole("button", { name: "Next result" }).click();
  await expect(preview.getByRole("heading")).not.toHaveText(title ?? "");
  await dialog.getByRole("button", { name: "Back to results" }).click();
  await expect(selected).toBeInViewport();
  await dialog.getByRole("button", { name: "Reset filters" }).click();
  await expect(dialog.getByLabel("Platform", { exact: true })).toHaveValue("");
  await expect(dialog.getByLabel("Severity", { exact: true })).toHaveValue("");
  const id = await selected.getAttribute("value");
  await input.fill(id ?? "");
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(selected).toHaveAttribute("value", id ?? "");
  await expect(
    dialog.getByRole("button", { name: "Copy rule ID" })
  ).toBeVisible();
});

test("Quick find ranks reference questions in the production index", async ({
  page,
}) => {
  const { input, list } = await openSearch(page);
  const first = list.getByRole("option").first();
  for (const [query, url] of [
    ["Event 4688", "/eventlogs/security/4688"],
    ["Sysmon Event ID 1", "/eventlogs/sysmon/1"],
    ["Where are Tomcat access logs?", "/linux/tomcat-access"],
    ["K8s audit logs", "/kubernetes/api-audit"],
    ["Kubernetes pod logs", "/kubernetes/cri-logs"],
    ["Docker container logs", "/containers/docker-output"],
    ["Apache error logs", "/linux/apache-error"],
    ["Where are Nginx logs?", "/linux/nginx-access"],
    ["Nginx request ID", "/linux/request-ids"],
    ["Kubernetes API audit logs", "/kubernetes/api-audit"],
    ["Where can I see failed logins on Windows?", "/eventlogs/security/4625"],
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- Each ranking must settle before replacing the same input.
    await test.step(query, async () => {
      await input.fill(query);
      await expect(list).toHaveAttribute("aria-busy", "false");
      await expect(first).toHaveAttribute("value", url);
    });
  }
});

test("search the production index for Kubernetes and Docker fields", async ({
  page,
}) => {
  const { dialog, input, list } = await openSearch(page);
  await input.fill("auditID");
  await dialog.getByRole("button", { name: /^Kubernetes/u }).click();
  await expect(list.getByRole("option").first()).toContainText(
    "API audit logs"
  );
  await dialog.getByRole("button", { name: /^Containers/u }).click();
  await input.fill("RepoDigests");
  await list
    .getByRole("option")
    .filter({ hasText: "Image identity" })
    .first()
    .click();
  await expect(page).toHaveURL("/containers/image-identity");
});

test("search the production cloud index by provider field", async ({
  page,
}) => {
  const { dialog, input, list } = await openSearch(page);
  await input.fill("RequesterObjectId");
  await dialog.getByRole("button", { name: /^Cloud\b/u }).click();
  await list
    .getByRole("option")
    .filter({ hasText: "Azure Blob requests" })
    .first()
    .click();
  await expect(page).toHaveURL("/cloud/azure-blob");
});
