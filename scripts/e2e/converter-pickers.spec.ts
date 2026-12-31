import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";
import LZString from "lz-string";

const STORAGE_KEY = "dfirhub-converter-settings";

test("the converter only auto-collapses the sidebar before a width is chosen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1060, height: 800 });
  await page.goto("/converter");
  const rail = page.locator(".resize-rail");
  await expect(rail).toHaveAccessibleName("Collapse sidebar");
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(rail).toHaveAccessibleName("Expand sidebar");
  await rail.click();
  await expect(rail).toHaveAccessibleName("Collapse sidebar");
  await page.reload();
  await expect(rail).toHaveAccessibleName("Collapse sidebar");
});

test("the keyboard selects targets and built-in pipelines", async ({
  page,
}) => {
  await page.goto("/converter");
  const target = page.getByRole("button", { name: /^Target:/u });
  await target.press("Enter");
  const targets = page.getByRole("menu", { name: "Targets" });
  await expect(
    targets.getByRole("menuitemradio", { name: "Splunk", exact: true })
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    targets.getByRole("menuitemradio", { name: "Splunk SPL2" })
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
    "ECS Windows",
    "ECS Elastic Defend",
    "ECS Windows (legacy)",
    "ECS Zeek Beats",
    "ECS Zeek Corelight",
    "ECS Kubernetes",
    "ECS macOS ESF",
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

test("target typeahead and wrapping move focus without changing the selection", async ({
  page,
}) => {
  await page.goto("/converter");
  const trigger = page.getByRole("button", { name: /^Target:/u });
  await trigger.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "Targets" });
  const selected = menu.getByRole("menuitemradio", { checked: true });
  await expect(selected).toBeFocused();
  await page.keyboard.type("cort");
  await expect(
    menu.getByRole("menuitemradio", { name: "Cortex XDR" })
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    menu.getByRole("menuitem", { name: "Request a target" })
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(selected).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleName("Target: Splunk");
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
  const splunk = menu.getByRole("menuitemcheckbox", {
    name: "Splunk",
    exact: true,
  });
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

test("Compare clears pipelines that do not apply to every selected target", async ({
  page,
}) => {
  await page.goto("/converter");
  const pipeline = page.getByRole("button", { name: /^Pipeline:/u });
  await pipeline.click();
  await page.getByRole("menuitemradio", { name: "Splunk CIM" }).click();
  await expect(pipeline).toHaveAccessibleName("Pipeline: Splunk CIM");
  await page.getByRole("button", { name: "Compare backends" }).click();
  await expect(pipeline).toHaveAccessibleName("Pipeline: None");
  await pipeline.click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Compare backends" }).click();
  await page.getByRole("button", { name: /^Target:/u }).click();
  await page.getByRole("menuitemradio", { name: "KQL (Kusto)" }).click();
  await pipeline.click();
  await page
    .getByRole("menuitemradio", { name: "Microsoft Defender XDR" })
    .click();
  await expect(pipeline).toHaveAccessibleName(
    "Pipeline: Microsoft Defender XDR"
  );
});

test("Microsoft targets keep their schema alongside configurable targets", async ({
  page,
}) => {
  await page.goto("/converter");
  const target = page.getByRole("button", { name: /^Target:/u });
  await target.click();
  const menu = page.getByRole("menu", { name: "Targets" });
  await expect(
    menu.getByRole("menuitemradio", {
      name: /^(?:Rapid7 InsightIDR|Datadog Cloud SIEM|Microsoft Defender XDR)$/u,
    })
  ).toHaveCount(3);
  await menu
    .getByRole("menuitemradio", { name: "Microsoft Defender XDR" })
    .click();
  await expect(page.locator(".converter-preset")).toContainText(
    "Advanced hunting"
  );
  await target.click();
  await menu.getByRole("menuitemradio", { name: "Microsoft Sentinel" }).click();
  await expect(page.locator(".converter-preset")).toContainText(
    "Sentinel ASIM"
  );
  await page.reload();
  await expect(target).toHaveAccessibleName("Target: Microsoft Sentinel");
  await page.getByRole("button", { name: "Compare backends" }).click();
  const pipeline = page.getByRole("button", { name: /^Pipeline:/u });
  await pipeline.click();
  const choices = page.getByRole("menu", { name: "Pipelines" });
  await expect(choices.getByText("Sentinel ASIM")).toBeVisible();
  await choices.getByRole("menuitemradio", { name: "Sysmon" }).click();
  await expect(pipeline).toHaveAccessibleName("Pipeline: Sysmon");
  await page.getByRole("button", { name: "Compare backends" }).click();
  await expect(page.locator(".converter-preset")).toContainText(
    "Sentinel ASIM"
  );
});

async function useLocalMonaco(page: Page) {
  await page.route(
    "https://cdn.jsdelivr.net/npm/monaco-editor@*/min/vs/**",
    (route) => {
      const { pathname } = new URL(route.request().url());
      const asset = pathname.slice(pathname.indexOf("/min/vs/"));
      return route.fulfill({
        path: "node_modules/monaco-editor" + asset,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }
  );
}

test.describe("Monaco startup", () => {
  // WebKit can otherwise serve the stylesheet without visiting the route.
  test.use({ serviceWorkers: "block" });

  test("the editable fallback holds its place and focus while Monaco styles load", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await useLocalMonaco(page);
    const styles = Promise.withResolvers<Route>();
    await page.route("**/vs/editor/editor.main.css", (route) =>
      styles.resolve(route)
    );
    await page.goto("/converter", { waitUntil: "domcontentloaded" });
    const stylesheet = await styles.promise;
    const fallback = page.locator(".converter-plain");
    await expect(fallback).toBeEditable();
    const origin = await fallback.evaluate((field) => {
      const box = field.getBoundingClientRect();
      const css = getComputedStyle(field);
      const pixels = (value: string) => Number(value.replace("px", ""));
      return {
        x: box.x + pixels(css.paddingLeft),
        y: box.y + pixels(css.paddingTop),
        height: pixels(css.lineHeight),
      };
    });
    await fallback.fill("title: Edited before startup");
    await stylesheet.fallback();
    const firstLine = page.locator(".monaco-editor .view-line").first();
    await expect(firstLine).toHaveCSS("position", "absolute");
    await expect(fallback).toBeFocused();
    await fallback.blur();
    await expect(fallback).toHaveCount(0);
    await expect(firstLine).toHaveText("title: Edited before startup");
    // Monaco may replace its virtual line as syntax highlighting arrives.
    // Require a painted line at the original text position.
    await expect
      .poll(() => firstLine.boundingBox())
      .toMatchObject({
        x: expect.closeTo(origin.x, 0),
        y: expect.closeTo(origin.y, 0),
        height: origin.height,
      });
  });
});

test("the Sigma editor stays styled and editable after leaving and returning", async ({
  page,
}) => {
  await useLocalMonaco(page);
  await page.goto("/converter");
  const editor = page.locator(".monaco-editor").first();
  const line = editor.locator(".view-line").first();
  await expect(line).toHaveCSS("position", "absolute");
  await page.locator('.workspace-rail a[href="/dashboard"]').click();
  await expect(page).toHaveURL("/dashboard");
  await page.locator('.workspace-rail a[href="/converter"]').click();

  await expect(line).toHaveCSS("position", "absolute");
  await expect(page.locator("head style.monaco-colors")).toHaveCount(1);
  await editor.click({ position: { x: 62, y: 24 } });
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("title: Restored");
  await expect(line).toHaveText("title: Restored");

  // Edits stay local to Monaco, but loading another example must replace them.
  await page.getByRole("button", { name: "Examples" }).click();
  const example = "Suspicious Scheduled Task Creation";
  await page.getByRole("menuitem", { name: example }).click();
  await expect(line).toHaveText(`title: ${example}`);
});

test("right-click Paste replaces the selection and has a native fallback", async ({
  page,
}) => {
  await useLocalMonaco(page);
  await page.addInitScript(() => {
    let allowed = true;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        readText() {
          if (!allowed) {
            throw new DOMException("Clipboard blocked", "NotAllowedError");
          }
          allowed = false;
          return Promise.resolve("first-paste");
        },
      },
    });
  });
  await page.goto("/converter");
  const lines = page.locator(".monaco-editor .view-lines").first();
  // Select all can scroll the virtualized lines to the end of the document.
  const editor = page.locator(".monaco-editor").first();
  const position = { x: 62, y: 24 };
  const paste = async () => {
    await editor.click({ position });
    await page.keyboard.press("ControlOrMeta+a");
    await editor.click({ button: "right", position });
    await page.getByRole("menuitem", { name: "Paste", exact: true }).click();
  };
  await paste();
  await expect(lines).toHaveText("first-paste");
  await paste();
  const native = page.locator("#native-rule-paste");
  await expect(native).toBeFocused();
  await native.evaluate((field) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "second-paste");
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: clipboardData });
    field.dispatchEvent(event);
  });
  await expect(native).toBeHidden();
  await expect(lines).toHaveText("second-paste");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(lines).toHaveText("first-paste");
});
