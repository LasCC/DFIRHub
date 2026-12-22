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
