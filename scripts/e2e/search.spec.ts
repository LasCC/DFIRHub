import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

async function openSearch(page: Page, sigma = false) {
  await page.goto(sigma ? "/converter" : "/");
  const trigger = page.locator("astro-island:not([ssr])").getByRole("button", {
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
      const results = root.querySelector<HTMLElement>("[cmdk-list]");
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
  await expect(page.locator(".path-entry")).toHaveCount(2);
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
  const id = await selected.getAttribute("data-value");
  await input.fill(id ?? "");
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(selected).toHaveAttribute("data-value", id ?? "");
  await expect(
    dialog.getByRole("button", { name: "Copy rule ID" })
  ).toBeVisible();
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
