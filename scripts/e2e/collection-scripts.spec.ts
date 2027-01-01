import { expect, test } from "@playwright/test";

import { EVIDENCE_FOLDER } from "../../src/lib/commandText";
import {
  generateBatch,
  generatePowerShell,
  generateWsl,
} from "../../src/lib/generators";
import { getResolvedEntries, getTargetBySlug } from "../../src/lib/kapefiles";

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

for (const [format, generate] of [
  ["PowerShell", generatePowerShell],
  ["Batch", generateBatch],
  ["WSL", generateWsl],
] as const) {
  test(`KapeTriage highlights the whole ${format} script and preserves the generated text`, async ({
    page,
  }) => {
    const target = getTargetBySlug("kapetriage");
    if (!target) {
      throw new Error("Missing KapeTriage collection");
    }
    const collection = {
      name: target.name,
      entries: getResolvedEntries(target),
    };
    const original = generate(collection, {
      source: "C:",
      destination: EVIDENCE_FOLDER,
    });
    expect(original.length).toBeGreaterThan(24_000);

    await page.goto("/artifact/kapetriage");
    const panel = page.locator("#command-output[aria-busy=false]");
    const pre = panel.locator("pre");
    const code = pre.locator("code");
    await pre.waitFor();
    await page.getByRole("tab", { name: format, exact: true }).click();
    await pre.scrollIntoViewIfNeeded();
    const warning = code
      .locator(".tok-keyword")
      .filter({ hasText: "WARNING:" });
    await expect(warning).toHaveText(
      format === "Batch" ? "REM WARNING:" : "# WARNING:"
    );
    await expect(warning).toBeInViewport();
    await expect(code).toHaveJSProperty("innerText", original);
    expect(await code.textContent()).toBe(original);

    await pre.press("End");
    const lastToken = code.locator(":scope > span:last-child > span").last();
    await expect(lastToken).toBeInViewport();
    await expect(pre).toBeFocused();
    await expect(code).toHaveJSProperty("innerText", original);
    expect(await code.locator("span").count()).toBeLessThan(1500);

    const destination = String.raw`F:\Case <example> & notes`;
    const source = "E:";
    await page.locator("#dest-input").fill(destination);
    await page.locator("#source-input").fill(source);
    const edited = generate(collection, { source, destination });
    await pre.scrollIntoViewIfNeeded();
    await pre.press("Home");
    await expect(warning).toBeInViewport();
    await expect(code.locator("example")).toHaveCount(0);
    await expect(code).toHaveJSProperty("innerText", edited);
    await page
      .getByRole("button", { name: "Copy command", exact: true })
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      edited
    );
  });
}

test("KapeTriage remains readable and copyable when workers are unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Worker", { value: undefined });
  });
  await page.goto("/artifact/kapetriage");
  const pre = page.locator("#command-output[aria-busy=false] pre");
  await pre.press("End");
  await expect
    .poll(() => pre.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Copy command", exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.length).toBeGreaterThan(24_000);
  await expect(pre).toHaveJSProperty("innerText", copied);
});

test("script controls keep early edits and follow keyboard tab selection", async ({
  page,
}) => {
  const gate = Promise.withResolvers<null>();
  await page.route("**/_astro/commandControls.*.js", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.goto("/artifact/prefetch");
  const panel = page.locator(".command-generator");
  const output = panel.getByRole("tabpanel");
  const source = panel.getByLabel("Source", { exact: true });
  const first = panel.getByRole("tab", { name: "PowerShell" });
  try {
    await page
      .locator("summary")
      .filter({ hasText: "Collection scripts" })
      .click();
    await expect(first).toBeDisabled();
    await expect(output.locator("pre")).toContainText("PowerShell");
    await source.fill("E:");
  } finally {
    gate.resolve(null);
  }
  await expect(first).toBeEnabled();
  await expect(output.locator("pre")).toContainText("E:");
  await first.press("ArrowRight");
  await expect(
    panel.getByRole("tab", { name: "Batch", selected: true })
  ).toBeFocused();
  await expect(output).toHaveAccessibleName("Batch");
  await expect(output).toContainText("collect.bat");
  const copy = output.getByRole("button", { name: "Copy command" });
  await source.fill('E:"');
  await expect(copy).toBeDisabled();
  await expect(output.locator("output")).toContainText("Remove double quotes");
  await expect(output.locator("pre")).toBeHidden();
  await source.fill("F:");
  await expect(copy).toBeEnabled();
  await expect(output.locator("pre")).toContainText("F:");
});
