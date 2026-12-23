import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import LZString from "lz-string";

const STORAGE_KEY = "dfirhub-converter-settings";

test("the keyboard selects targets and built-in pipelines", async ({
  page,
}) => {
  await page.goto("/converter");
  const target = page.getByRole("button", { name: /^Target:/u });
  await target.press("Enter");
  const targets = page.getByRole("menu", { name: "Targets" });
  await expect(
    targets.getByRole("menuitemradio", { name: "Splunk" })
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    targets.getByRole("menuitemradio", { name: "Elastic ES|QL" })
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(targets).toBeHidden();
  await expect(target).toHaveAccessibleName("Target: Elastic ES|QL");
  await expect(target).toBeFocused();

  const pipeline = page.getByRole("button", { name: /^Pipeline:/u });
  await pipeline.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "Pipelines" });
  await expect(menu.getByRole("menuitemradio")).toHaveText([
    "None",
    "Sysmon",
    "Windows audit",
    "Windows log sources",
  ]);
  await expect(
    menu.getByRole("menuitemradio", { checked: true })
  ).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(
    menu.getByRole("menuitemradio", { name: "Sysmon" })
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pipeline).toHaveAccessibleName("Pipeline: Sysmon");
  await page.reload();
  await expect(pipeline).toHaveAccessibleName("Pipeline: Sysmon");
  await pipeline.click();
  await menu.getByRole("menuitemradio", { name: "None" }).click();
  await expect(pipeline).toHaveAccessibleName("Pipeline: None");
});

test("a small screen shows the last selected target and keeps Compare open", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/converter");
  const target = page.getByRole("button", { name: /^Target:/u });
  await target.click();
  const menu = page.getByRole("menu", { name: "Targets" });
  await expect(menu).toBeInViewport({ ratio: 0.99 });
  const last = menu.getByRole("menuitemradio", { name: "SentinelOne" });
  await last.click();
  await expect(target).toHaveAccessibleName("Target: SentinelOne");
  await target.click();
  await expect(last).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Compare backends" }).click();
  await target.click();
  const splunk = menu.getByRole("menuitemcheckbox", { name: "Splunk" });
  await expect(splunk).toBeChecked();
  await splunk.click();
  await expect(splunk).not.toBeChecked();
  await menu.getByRole("menuitemcheckbox", { name: "Cortex XDR" }).click();
  await expect(menu).toBeVisible();
  await expect(target).toHaveAccessibleName("Target: 3 targets");
  await page.keyboard.press("Escape");
  await expect(target).toBeFocused();
});

test("old settings and shared links keep only supported options", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        selectedBackend: "esql",
        autoConvert: false,
        customPipelineYaml: "old mapping",
        backendOptions: [{ key: "old", value: "true" }],
        filterYml: "old filter",
        correlationMethod: "stats",
      })
    );
  }, STORAGE_KEY);
  const legacy = LZString.compressToEncodedURIComponent(
    JSON.stringify({
      backend: "kusto",
      rule: "title: Saved rule",
      pipeline: "sysmon",
      customPipeline: "old shared mapping",
      targets: "invalid",
    })
  );
  await page.goto(`/converter#s=${legacy}`);
  await expect(
    page.getByRole("button", { name: "Target: KQL (Kusto)" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Pipeline: Sysmon" }).click();
  const menu = page.getByRole("menu", { name: "Pipelines" });
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("menuitemradio", { name: "Sysmon" })
  ).toBeChecked();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "{}"),
        STORAGE_KEY
      )
    )
    .toEqual({
      autoConvert: false,
      multiMode: false,
      selectedBackend: "kusto",
      selectedMulti: ["splunk", "kusto"],
      selectedPipeline: "sysmon",
    });
});

test("a keyboard-selected example exports its own YAML", async ({ page }) => {
  await page.goto("/converter");
  const examples = page.getByRole("button", { name: "Examples" });
  await examples.press("Enter");
  const menu = page.getByRole("menu", { name: "Example rules" });
  const title = "Suspicious Scheduled Task Creation";
  await menu.getByRole("menuitem", { name: title }).press("Enter");
  await expect(menu).toBeHidden();
  await expect(examples).toBeFocused();

  const trigger = page.getByRole("button", { name: "Export", exact: true });
  await trigger.press("Enter");
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /^Sigma rule/u }).press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("rule.yml");
  expect(await readFile(await file.path(), "utf-8")).toContain(
    "title: " + title
  );
  await expect(trigger).toBeFocused();
});
