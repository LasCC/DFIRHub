import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { load } from "js-yaml";

import type { EvidenceArtifact } from "../../src/lib/evidence";
import { clipboard, trackClipboard } from "./clipboard";

test.beforeEach(async ({ page }) => {
  await trackClipboard(page);
});

test("BloodDesk links the Windows app to both Linux guides and serves a scoped local target", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/category/apps");
  await page.locator("#category-search").fill("BloodDeskService");
  await expect(
    page.locator("#category-targets [data-artifact-link]")
  ).toHaveCount(1);
  await page.locator('#category-targets a[href="/artifact/blooddesk"]').click();
  await expect(
    page.locator(".query-result:visible code").first()
  ).toContainText("recent.txt");
  const source = "/targets/apps/BloodDesk.tkape";
  await expect(page.locator(`a[href="${source}"]`)).toBeVisible();
  const response = await page.request.get(source);
  expect(response.ok()).toBe(true);
  const data = load(await response.text()) as {
    Author: string;
    Targets: { FileMask: string }[];
  };
  expect(data.Author).toBe("DFIRHub");
  expect(data.Targets.map((target) => target.FileMask)).toEqual([
    "recent.txt",
    "config.ini",
    "cloudflared.exe",
    "blooddesk-tunnel.log",
    "blooddesk.exe",
    "blooddesk-cli.exe",
  ]);
  const checkGuide = async (slug: string) => {
    const guide = load(
      readFileSync(`src/content/linux/network/${slug}.yaml`, "utf-8")
    ) as Pick<EvidenceArtifact, "name" | "offline" | "live">;
    const links = page.getByRole("list", { name: "On Linux", exact: true });
    await links.locator(`a[href="/linux/${slug}"]`).click();
    await expect(page).toHaveURL(`/linux/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      guide.name
    );
    await expect(page.locator(".detail-art img")).toHaveAttribute(
      "src",
      /^\/apps\/blooddesk\.[\w-]{12}\.webp$/u
    );
    await expect(
      page.getByRole("link", { name: "All Windows AI tools" })
    ).toHaveCount(0);
    const panel = page.locator(".query-formats");
    const copy = panel.getByRole("button", {
      name: "Copy command to clipboard",
    });
    await copy.click();
    await expect.poll(() => clipboard(page)).toBe(guide.live?.command);
    await panel.getByRole("radio", { name: "Offline" }).check();
    await copy.click();
    await expect.poll(() => clipboard(page)).toBe(guide.offline.command);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(390);
    await page
      .getByRole("list", { name: "On Windows", exact: true })
      .getByRole("link", { name: "BloodDesk" })
      .click();
    await expect(page).toHaveURL("/artifact/blooddesk");
  };
  await checkGuide("blooddesk");
  await checkGuide("blooddesk-sessions");
});

test("KuKu Remote separates user and pre-login audits and links the Linux agent timeline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/category/apps");
  await page.locator("#category-search").fill("KuKuRemoteService");
  await page
    .locator('#category-targets a[href="/artifact/kukuremote"]')
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "KuKu Remote"
  );
  await expect(
    page.locator(".query-result:visible code").first()
  ).toContainText("security_audit.jsonl*");
  const source = "/targets/apps/KuKuRemote.tkape";
  await expect(page.locator(`a[href="${source}"]`)).toBeVisible();
  const response = await page.request.get(source);
  expect(response.ok()).toBe(true);
  const { Targets } = load(await response.text()) as {
    Targets: { Path: string; FileMask: string }[];
  };
  await page
    .getByRole("searchbox", { name: "Filter paths" })
    .fill("security_audit");
  const auditPaths = Targets.filter(
    (target) => target.FileMask === "security_audit.jsonl*"
  ).map((target) => target.Path + target.FileMask);
  expect(auditPaths).toEqual([
    String.raw`C:\Users\%user%\AppData\Roaming\KuKuRemote\security_audit.jsonl*`,
    String.raw`C:\ProgramData\KuKuRemote\SystemHost\security_audit.jsonl*`,
  ]);
  await expect(page.locator(".path-entry:visible code")).toHaveText(auditPaths);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "KuKu Remote agent sessions" }).click();
  await expect(page).toHaveURL("/linux/kuku-remote");
  await page.getByRole("radio", { name: "Offline" }).check();
  await page.getByRole("button", { name: "Copy command to clipboard" }).click();
  await expect
    .poll(() => clipboard(page))
    .toContain("./kuku-remote-audit.jsonl");
  await expect(
    page.locator('a[href="/samples/linux/kuku-remote-audit.jsonl"]')
  ).toBeVisible();
  await page
    .getByRole("list", { name: "On Windows", exact: true })
    .getByRole("link", { name: "KuKu Remote" })
    .click();
  await expect(page).toHaveURL("/artifact/kukuremote");
});

async function jump(page: Page, name: string) {
  const sections = page.getByRole("navigation", { name: "On this page" });
  await sections.getByRole("link", { name, exact: true }).click();
  await expect(page.locator("h2:target")).toBeInViewport();
}

test("section links stay visible and follow the reading position", async ({
  page,
}) => {
  await page.goto("/eventlogs/security/4624");
  const sections = page.getByRole("navigation", { name: "On this page" });
  const current = sections.locator('[aria-current="location"]');
  await expect(current).toHaveText("What to check");
  await jump(page, "Event fields");
  await expect(current).toHaveText("Event fields");
  await jump(page, "Related");
  await expect(current).toHaveText("Related");
  await expect(sections).toBeInViewport({ ratio: 1 });
  // The query stays pinned beside the article, so it is never out of reach.
  await jump(page, "Sample event");
  await expect(page.locator("#query-heading")).toBeInViewport();
  await expect(page.locator("#sample-heading-0")).toBeFocused();
});

test("the pinned sidebar stops above the scrollable related events", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/eventlogs/security/4742");
  await jump(page, "Sample event");
  await expect(page.locator("#query-heading")).toBeInViewport();
  await expect(
    page.locator('[aria-labelledby="collect-heading"]')
  ).toBeInViewport({
    ratio: 1,
  });

  await jump(page, "Related");
  const sidebarBottom = await page
    .locator(".detail-sidebar")
    .evaluate((element) => element.getBoundingClientRect().bottom);
  const relatedTop = await page
    .locator(".related-panel")
    .evaluate((element) => element.getBoundingClientRect().top);
  expect(sidebarBottom).toBeLessThan(relatedTop);

  const events = page.getByRole("list", { name: "More in Security" });
  const links = events.getByRole("link");
  await expect(links).toHaveCount(12);
  await expect(links.last()).not.toBeInViewport();
  await events.press("End");
  await expect(links.last()).toBeInViewport();
  await expect(links.first()).not.toBeInViewport();
  await expect(page.locator("#category-heading")).toBeInViewport();
});

for (const [path, name, width] of [
  ["/eventlogs/windows-powershell/600", "More in Windows PowerShell", 2240],
  ["/eventlogs/security/4688", "Investigate with", 320],
] as const) {
  test(`related icons keep event IDs, titles and arrows aligned on ${path}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await jump(page, "Related");
    const list = page.getByRole("list", { name });
    await expect(list.locator("img")).toHaveCount(
      await list.getByRole("link").count()
    );
    const rows = await list.evaluate((element) =>
      [...element.querySelectorAll("a")].map((link) => {
        const [icon, id, title, arrow] = [...link.children].map((child) =>
          child.getBoundingClientRect()
        );
        return {
          iconRight: icon.right,
          id: id.left,
          title: title.left,
          arrow: arrow.left,
          aligned: arrow.top < id.bottom && arrow.bottom > id.top,
        };
      })
    );
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      expect(row.aligned).toBe(true);
      expect(row.iconRight).toBeLessThan(row.id);
      expect(row.id).toBe(rows[0].id);
      expect(row.title).toBe(rows[0].title);
      expect(row.title - row.id).toBeLessThan(80);
      expect(row.arrow).toBeGreaterThan(row.title);
    }
  });
}

test("related events use the linked log's artwork alongside app icons", async ({
  page,
}) => {
  await page.goto("/eventlogs/windows-defender/5001");
  await jump(page, "Related");
  const list = page.getByRole("list", { name: "Investigate with" });
  const system = list.locator('a[href="/eventlogs/system/7040"] img');
  await expect(system).toHaveAttribute("src", "/categories/system.svg");
  await expect(
    list.locator('a[href="/eventlogs/powershell/4104"] img')
  ).toHaveAttribute("src", /^\/apps\/powershellconsole\./u);
});

test("a section link marks its section on a page too short to scroll", async ({
  page,
}) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1720, height: 1400 });
  await page.goto("/linux/login-records");
  const current = page
    .getByRole("navigation", { name: "On this page" })
    .locator('[aria-current="location"]');
  const chosen = page.locator("[data-chosen] h2");
  await jump(page, "Shell query");
  await expect(current).toHaveText("Shell query");
  await expect(chosen).toHaveAttribute("id", "query-heading");
  await jump(page, "Related");
  await expect(current).toHaveText("Related");
  await expect(chosen).toHaveAttribute("id", "related-heading");

  // Scrolling away hands the position back to the reader.
  await page.setViewportSize({ width: 1720, height: 700 });
  await page.clock.fastForward(1100);
  await page.mouse.wheel(0, -2000);
  await expect(chosen).toHaveCount(0);
  await expect(current).toHaveText("Evidence paths");
});

test("collection filters reveal matching paths and copy only those paths", async ({
  page,
}) => {
  await page.goto("/artifact/kapetriage");
  const paths = page.getByRole("region", {
    name: /Paths on disk/u,
  });
  const filter = paths.getByRole("searchbox", { name: "Filter paths" });
  // Several targets contain the same path. Copy all includes every row,
  // including those in groups that have not been opened.
  const all = await paths.locator(".path-entry code").allTextContents();
  expect(new Set(all).size).toBeLessThan(all.length);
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
  await paths
    .getByRole("button", { name: "Copy all paths to clipboard" })
    .click();
  expect(await clipboard(page)).toBe(all.join("\n"));
});

test("a slow clipboard write cannot mark a new selection as copied", async ({
  page,
}) => {
  await page.goto("/linux/cron");
  await page.evaluate(() => {
    const changed = Promise.withResolvers<undefined>();
    document.addEventListener("input", () => changed.resolve(undefined), {
      once: true,
    });
    navigator.clipboard.writeText = () => changed.promise;
  });
  const copy = page.locator('[data-copy-kind="all"]');
  await copy.click();
  await page
    .getByRole("searchbox", { name: "Filter paths" })
    .fill("/var/spool");
  await expect(page.locator("#live-announcer")).toHaveText(
    "Paths copied to clipboard"
  );
  expect(await copy.getByText("Copied").isVisible()).toBe(false);
});

test("registry filters copy each matching key once", async ({ page }) => {
  await page.goto("/registry/windows-defender");
  const filter = page.getByRole("searchbox", {
    name: "Filter keys and values",
  });
  const keys = page.getByRole("button", { name: /^Copy key path:/u });
  const all = await keys.locator("code").allTextContents();
  const allKeys = [...new Set(all)];
  const copyAll = page.getByRole("button", {
    name: "Copy all key paths to clipboard",
  });
  await expect(copyAll).toHaveAttribute("data-copy", allKeys.join("\n"));
  await filter.fill("SpyNet");
  const matches = await keys.locator("code").allTextContents();
  const unique = [...new Set(matches)];
  expect(unique.length).toBeLessThan(matches.length);
  expect(unique.length).toBeLessThan(allKeys.length);
  await expect(page.locator("#keys-heading .trace-count")).toHaveText(
    `${matches.length} / ${all.length}`
  );
  const copy = page.getByRole("button", {
    name: "Copy matching key paths to clipboard",
  });
  await expect(copy).toHaveText(`Copy ${unique.length}`, {
    useInnerText: true,
  });
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(unique.join("\n"));
  await filter.fill("no-such-dfirhub-key");
  await expect(copy).toBeDisabled();
  await filter.press("Escape");
  await expect(filter).toBeFocused();
  await expect(keys).toHaveCount(all.length);
  await copyAll.click();
  await expect.poll(() => clipboard(page)).toBe(allKeys.join("\n"));
});

for (const [path, noun, term, expected] of [
  [
    "/linux/cron",
    "paths",
    "/VAR/spool",
    "/var/spool/cron/crontabs/\n/var/spool/cron/",
  ],
  [
    "/cloud/snowflake-access",
    "locations",
    "numeric IDs",
    "SNOWFLAKE.ACCOUNT_USAGE.LOGIN_HISTORY",
  ],
] as const) {
  test(`${path} filters evidence and copies only matching ${noun}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 780 });
    await page.goto(path);
    const filter = page.getByRole("searchbox", { name: `Filter ${noun}` });
    const list = page.locator("[data-evidence-frame] ul");
    await expect(list).toHaveAccessibleName(
      new RegExp(`Evidence ${noun}`, "u")
    );
    await expect(list).toHaveAttribute(
      "id",
      (await filter.getAttribute("aria-controls")) ?? ""
    );
    const values = list.getByRole("button").locator("code");
    const all = await values.allTextContents();
    expect(all.length).toBeGreaterThan(2);
    if (noun === "paths") {
      await expect(list).toHaveAttribute("tabindex", "0");
      await list.press("End");
      await expect
        .poll(() => list.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
    }

    await filter.fill(term);
    await expect(values).toHaveText(expected.split("\n"));
    await expect(list).toHaveAttribute("tabindex", "-1");
    const copy = page.getByRole("button", {
      name: `Copy matching ${noun} to clipboard`,
    });
    await copy.click();
    await expect.poll(() => clipboard(page)).toBe(expected);
    await filter.fill("no-such-dfirhub-location");
    await expect(copy).toBeDisabled();
    await expect(page.getByText("No matches", { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Clear filter", exact: true })
      .click();
    await expect(filter).toBeFocused();
    await expect(filter).toHaveValue("");
    await expect(values).toHaveText(all);
    await page
      .getByRole("button", { name: `Copy ${noun} to clipboard` })
      .click();
    await expect.poll(() => clipboard(page)).toBe(all.join("\n"));
  });
}

test("desktop branding sits at the left and query methods align with the editor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/linux/ai-web-visits");
  const brand = page.locator(".workspace-rail .rail-brand");
  await expect(brand).toHaveText("DFIRHub");
  expect(
    await brand.locator("a").evaluate((link) => {
      const rect = link.getBoundingClientRect();
      const rail = link.closest(".rail-brand");
      if (!rail) {
        return false;
      }
      const gap = rect.left - rail.getBoundingClientRect().left;
      return gap >= 0 && gap < 16;
    })
  ).toBe(true);
  const panel = page.locator(".query-formats");
  expect(
    await panel.evaluate((formats) => {
      const track = getComputedStyle(formats, "::before");
      const editor = formats
        .querySelector(".query-editor")
        ?.getBoundingClientRect();
      const tabs = formats.querySelectorAll(":scope > label");
      return (
        track.marginLeft === "0px" &&
        track.marginRight === "0px" &&
        editor?.left === tabs[0].getBoundingClientRect().left &&
        editor.right === tabs[1].getBoundingClientRect().right
      );
    })
  ).toBe(true);
  await expect(panel.getByRole("radio", { name: "Live" })).toBeChecked();
  await expect(panel.getByRole("textbox")).toHaveValue(
    "~/.config/google-chrome"
  );
  await expect(
    panel.getByRole("button", { name: "Chrome", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Chromium" }).click();
  await expect(panel.getByRole("textbox")).toHaveValue("~/.config/chromium");
  await expect(panel.locator("pre:visible")).toContainText(
    "find ~/.config/chromium -maxdepth"
  );
});

test("Linux Live previews, copies and restores a log path independently of Offline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/linux/request-ids");
  const panel = page.locator(".query-formats");
  const copy = panel.getByRole("button", { name: "Copy command to clipboard" });
  const code = panel.locator("pre:visible code");
  const live = panel.getByRole("radio", { name: "Live" });
  await expect(panel.getByRole("radio").first()).toHaveAccessibleName("Live");
  await expect(live).toBeChecked();
  const input = panel.getByRole("textbox", { name: /Access log/u });
  await expect(code).toContainText(
    "tail -n 1000 -- '/var/log/nginx/access.log'"
  );
  const original = await code.textContent();
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(original);
  await expect(input).toHaveValue("/var/log/nginx/access.log");
  await input.fill("/case/O'Brien <logs>/$1");
  const changed = original?.replace(
    "'/var/log/nginx/access.log'",
    () => "'/case/O'\\''Brien <logs>/$1'"
  );
  expect(await code.textContent()).toBe(changed);
  await expect(code.locator("logs")).toHaveCount(0);
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(changed);
  await panel.getByRole("radio", { name: "Offline" }).click();
  await expect(code).toContainText("./access.txt");
  const offline = await code.textContent();
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(offline);
  await live.click();
  expect(await code.textContent()).toBe(changed);
  await panel.getByRole("button", { name: "Clear access log" }).click();
  await expect(code).toContainText(`"\${ACCESS_LOG:?set ACCESS_LOG}"`);
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(await code.textContent());
  await panel
    .getByRole("button", { name: "Restore default access log" })
    .click();
  expect(await code.textContent()).toBe(original);
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(original);
});

test("OpenCode uses the log folder and keeps Copy on the active code block", async ({
  page,
}) => {
  await page.goto("/linux/opencode-logs");
  const panel = page.locator(".query-formats");
  await expect(panel.getByRole("radio", { name: "Live" })).toBeChecked();
  await expect(panel.getByRole("textbox")).toHaveValue(
    "~/.local/share/opencode/log"
  );
  const editor = panel.locator(".query-editor:visible");
  const code = editor.locator("pre code");
  await expect(code).toContainText(
    "find ~/.local/share/opencode/log -maxdepth"
  );
  const copy = editor
    .locator(".command-toolbar")
    .getByRole("button", { name: "Copy command to clipboard" });
  await copy.click();
  await expect.poll(() => clipboard(page)).toBe(await code.textContent());
});

test("event queries share the accented code toolbar across methods", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/eventlogs/system/7001");
  const panel = page.locator(".query-formats");
  const checkMethod = async (name: string) => {
    await panel.getByRole("radio", { name, exact: true }).click();
    const editor = panel.locator(".query-editor:visible");
    const toolbar = editor.locator(".command-toolbar");
    const copy = toolbar.getByRole("button", {
      name: "Copy command to clipboard",
    });
    await expect(
      toolbar.getByRole("checkbox", { name: "Wrap query lines" })
    ).toBeVisible();
    await expect(copy).toHaveClass(/panel-action-primary/u);
    await copy.click();
    await expect
      .poll(() => clipboard(page))
      .toBe(await editor.locator("pre code").textContent());
    expect(
      await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth)
    ).toBe(true);
  };
  await checkMethod("Live");
  await checkMethod("Offline");
  await checkMethod("wevtutil");
  await checkMethod("Event Viewer");
});

test("Linux Live validates separate arguments and keeps unset variables guarded", async ({
  page,
}) => {
  await page.goto("/linux/postgres-sessions");
  const panel = page.locator(".query-formats");
  await expect(panel.getByRole("radio", { name: "Live" })).toBeChecked();
  const copy = panel.getByRole("button", { name: "Copy command to clipboard" });
  await panel.locator('[name="PGSOCKET"]').fill("/run/postgresql");
  const port = panel.locator('[name="PGPORT"]');
  await port.fill("99999");
  await expect(copy).toBeDisabled();
  await expect(port).toHaveAttribute("aria-invalid", "true");
  await port.fill("5432");
  await copy.click();
  await expect
    .poll(() => clipboard(page))
    .toContain(
      `-h '/run/postgresql' -p '5432' -d "\${PGDATABASE:?set PGDATABASE}"`
    );
  await page.goto("/linux/cron");
  await expect(page.locator(".live-inputs")).toHaveCount(0);
});

test("event 20003 keeps field names and status definitions in one scroll area", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/eventlogs/system/20003");
  const current = page
    .getByRole("navigation", { name: "On this page" })
    .locator('[aria-current="location"]');
  await expect(current).toHaveText("Event fields");
  const list = page.locator("#fields-heading-list");
  await expect(list).not.toContainText("7045");
  await expect(list).toHaveCSS("opacity", "1", { pseudo: "after" });
  await list.press("End");
  await expect(list).toHaveCSS("opacity", "1", { pseudo: "before" });
  await list.locator("summary").click();
  await expect(
    list.getByText("Installation Successful", { exact: true })
  ).toBeInViewport();
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  await filter.fill("0x00000002");
  await expect(list.locator("summary")).toHaveText("1 of 13 known values");
  await expect(list.locator("dd:visible")).toHaveText("File Not Found");
  await page
    .getByRole("button", { name: "Copy matching field names to clipboard" })
    .click();
  await expect.poll(() => clipboard(page)).toBe("AddServiceStatus");
  await filter.clear();
  await expect(list.locator("dd:visible")).toHaveCount(13);
  await expect(
    page.locator(".event-sample .scroll-viewport").first()
  ).toHaveCSS("opacity", "1", { pseudo: "after" });
});

test("the CyberChef panel renders its icon", async ({ page }) => {
  await page.goto("/artifact/kapetriage");
  const icon = page.locator("#cyberchef-heading img");
  await expect(icon).toHaveAttribute("src", "/sources/cyberchef.svg");
  await expect
    .poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test("all event fields scroll beneath the filter on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/eventlogs/security/4742");
  await jump(page, "Event fields");
  const list = page.getByRole("list", { name: /Event fields/u });
  const fields = list.getByRole("button");
  await expect(fields).toHaveCount(29);
  await expect(fields.first()).toHaveText("TargetUserName");
  await expect(fields.last()).not.toBeInViewport();
  await list.press("End");
  await expect(fields.last()).toBeInViewport();
  await expect(fields.first()).not.toBeInViewport();
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  await expect(filter).toBeInViewport();
  await filter.fill("name");
  await expect(fields.first()).toBeInViewport({ ratio: 1 });
  expect(await list.evaluate((element) => element.scrollTop)).toBe(0);
});

test("event field search finds offscreen rows and restores collapsed values", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/eventlogs/security/4624");
  await jump(page, "Event fields");
  const field = page.locator("[data-copy-kind=field]").last();
  await expect(field).not.toBeInViewport();
  const name = (await field.textContent())?.trim() ?? "";
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  await filter.fill(name);
  await expect(field).toBeInViewport();
  await field.click();
  await expect.poll(() => clipboard(page)).toBe(name);
  await filter.clear();
  await expect(field).not.toBeInViewport();

  const value = page.getByText(/^RemoteInteractive:/u);
  await expect(value).toBeHidden();
  await filter.fill("RemoteInteractive");
  await expect(value).toBeVisible();
  await page
    .getByRole("button", { name: "Copy matching field names to clipboard" })
    .click();
  await expect.poll(() => clipboard(page)).toBe("LogonType");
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
  await page
    .locator(
      ".command-generator:has(#command-output[aria-busy=false]) #source-input"
    )
    .fill("E:");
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

test("query hints stay readable on hover, focus and Escape", async ({
  page,
}) => {
  await page.goto("/artifact/prefetch");
  const help = page.getByRole("button", { name: "About query methods" });
  const tooltip = page.getByRole("tooltip");
  await help.hover();
  await expect(tooltip).toContainText("Offline");
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();

  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await help.focus();
  await expect(tooltip).toBeVisible();
  await expect(help).toHaveAccessibleDescription(/Offline/u);
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await expect(help).toBeFocused();
});

for (const width of [1280, 320]) {
  test(`filtering paths keeps the toolbar steady and copies just the matches at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/artifact/chrome");
    const paths = page.locator(".path-browser");
    const filter = paths.getByRole("searchbox", { name: "Filter paths" });
    const compact = paths.getByRole("checkbox", { name: "Compact paths" });
    await expect(filter).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const before = await compact.boundingBox();
    await filter.fill("Cookies");
    const rows = paths.locator(".path-entry:visible code");
    await expect(rows).toHaveCount(3);
    expect(await compact.boundingBox()).toEqual(before);
    await paths
      .getByRole("button", { name: "Copy matching paths to clipboard" })
      .click();
    const expected = (await rows.allTextContents()).join("\n");
    await expect.poll(() => clipboard(page)).toBe(expected);
    await paths.getByRole("button", { name: "Clear path filters" }).click();
    await expect(filter).toBeFocused();
    await expect(filter).toHaveValue("");
    await expect(
      page.locator(".query-result:visible .query-target")
    ).toContainText("History*");
  });
}

test("path type controls work without loading the collection script editor", async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/_astro\/(?:commandControls|react)\./u.test(pathname)) {
      chunks.push(pathname);
    }
  });
  await page.goto("/artifact/chrome");
  const browser = page.locator(".path-browser");
  const rows = browser.getByRole("button", { name: /^Copy path:/u });
  const all = await rows.count();
  expect(all).toBeGreaterThan(1);
  const types = browser.getByRole("checkbox", { name: "Show path types" });
  await types.press("Space");
  const filters = browser.getByRole("group", { name: "Path types" });
  await expect(filters).toBeVisible();
  await filters.getByRole("checkbox").first().press("Space");
  await expect(browser.locator(".type-count")).toHaveText("1");
  const matches = await rows.locator("code").allTextContents();
  expect(matches.length).toBeLessThan(all);
  expect(matches.length).toBeGreaterThan(0);
  await types.press("Space");
  await expect(filters).toBeHidden();
  await browser
    .getByRole("button", { name: "Copy matching paths to clipboard" })
    .click();
  await expect.poll(() => clipboard(page)).toBe(matches.join("\n"));
  await browser.getByRole("button", { name: "Clear path filters" }).click();
  await expect(rows).toHaveCount(all);
  expect(chunks).toEqual([]);
  const panel = page.locator(".command-generator");
  await page
    .locator("summary")
    .filter({ hasText: "Collection scripts" })
    .click();
  await expect(panel.getByRole("tab", { name: "Batch" })).toBeEnabled();
  expect(chunks).toEqual([expect.stringContaining("/_astro/commandControls.")]);
});

test("compact mode keeps matching paths, copy and wrapping independent", async ({
  page,
}) => {
  await page.goto("/artifact/anydesk");
  const paths = page.getByRole("region", {
    name: /Paths on disk/u,
  });
  await paths.getByRole("searchbox").fill(".trace");
  const rows = page.getByRole("button", { name: /^Copy path:/u });
  const first = rows.first();
  const values = await rows.locator("code").allTextContents();
  await expect(first.locator("p")).toBeVisible();
  const compact = paths.getByRole("checkbox", { name: "Compact paths" });
  await compact.press("Space");
  await expect(compact).toBeChecked();
  await expect(first.locator("p")).toBeHidden();
  await expect(rows.locator("code")).toHaveText(values);
  await first.click();
  await expect.poll(() => clipboard(page)).toBe(values[0]);

  const result = page.locator(".query-result:visible");
  const code = result.locator("pre code");
  const original = await code.textContent();
  await result.getByRole("checkbox", { name: "Wrap query lines" }).uncheck();
  await expect(code).toHaveCSS("white-space", "pre");
  await result
    .getByRole("button", { name: "Copy command to clipboard" })
    .click();
  await expect.poll(() => clipboard(page)).toBe(original);
});

test.describe("touch references without JavaScript", () => {
  test.use({
    hasTouch: true,
    javaScriptEnabled: false,
    viewport: { width: 320, height: 740 },
  });

  test("a closed collection group exposes its paths without JavaScript", async ({
    page,
  }) => {
    await page.goto("/artifact/basiccollection");
    const group = page.locator(".path-group details").nth(1);
    const path = group.locator(".path-entry code").first();
    await expect(path).toBeHidden();
    await group.locator("summary").tap();
    await expect(path).toBeVisible();
    await expect(path).not.toBeEmpty();
  });

  test("query hints open and dismiss inside a narrow viewport", async ({
    page,
  }) => {
    await page.goto("/artifact/anydesk");
    const help = page.getByRole("button", { name: "About query methods" });
    const tip = page.getByRole("tooltip");
    await help.tap();
    await expect(tip).toContainText("Offline");
    await expect(tip).toBeInViewport({ ratio: 1 });
    await help.tap();
    await expect(tip).toBeHidden();
  });
});

test.describe("touch references", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  test("app artwork, help and shortcuts work from the catalog", async ({
    page,
  }) => {
    await page.goto("/artifacts");
    const app = page.locator('.catalog-group a[href="/artifact/anydesk"]');
    const thumbnail = app.locator("img");
    await expect(thumbnail).toHaveAttribute(
      "src",
      /^\/apps\/anydesk\.[\w-]{12}\.48\.webp$/u
    );
    await expect(thumbnail).toHaveJSProperty("naturalWidth", 48);
    const small = await thumbnail.getAttribute("src");
    await app.tap();
    const large = page.locator(".detail-art img");
    await expect(large).toHaveAttribute(
      "src",
      (small ?? "").replace(".48.webp", ".webp")
    );
    await expect(large).toHaveJSProperty("naturalWidth", 128);
    const shortcuts = page.getByRole("navigation", { name: "On this page" });
    await shortcuts.getByRole("link", { name: "Artifact query" }).tap();
    await expect(page.locator("#query-heading")).toBeInViewport();
    const help = page.getByRole("button", { name: "About query methods" });
    await help.tap();
    const tip = page.getByRole("tooltip");
    await expect(tip).toBeInViewport({ ratio: 1 });
    await help.tap();
    await expect(tip).toBeHidden();
    await help.tap();
    await page.getByRole("radio", { name: "Offline" }).tap();
    await expect(tip).toBeHidden();
    await expect(page.locator(".query-result:visible")).toContainText(
      "read-only image"
    );
    await shortcuts.getByRole("link", { name: "Collection scripts" }).tap();
    await expect(page.locator("#source-input")).toBeInViewport();
    await shortcuts.getByRole("link", { name: "Paths on disk" }).tap();
    await expect(page.locator("#paths-heading")).toBeInViewport();
  });
});

test("the artifact outline opens on narrow screens and leads from paths to interpretation and tools", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/artifact/anydesk");
  const sections = page.getByRole("navigation", { name: "On this page" });
  await expect(sections.locator('[aria-current="location"]')).toHaveText(
    "Paths on disk"
  );
  await expect(page.locator(".path-entry").first()).toBeInViewport();
  const open = page.getByRole("button", { name: "Show all sections" });
  await open.click();
  await expect(
    sections.getByRole("link", { name: "References" })
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.click();
  await jump(page, "What it shows");
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#insight-heading")).toBeFocused();
  const tops = await page.evaluate(() =>
    ["paths-heading", "insight-heading", "query-heading"].map(
      (id) =>
        document.querySelector(`#${id}`)?.getBoundingClientRect().top ?? -1
    )
  );
  expect(tops[0]).toBeLessThan(tops[1]);
  expect(tops[1]).toBeLessThan(tops[2]);
});
