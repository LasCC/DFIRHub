import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

async function expectLargerIcon(page: Page, topic: string) {
  const arc = page.locator(".arc");
  await expect(arc.locator("[data-active]")).toHaveAttribute(
    "data-topic",
    topic
  );
  await expect
    .poll(() =>
      arc.locator(".art").evaluateAll((icons) => {
        const widths = icons.map((icon) => icon.getBoundingClientRect().width);
        const active = icons.findIndex((icon) => icon.closest("[data-active]"));
        return (
          widths[active] / Math.max(...widths.filter((_, i) => i !== active))
        );
      })
    )
    .toBeGreaterThan(1.6);
}

async function expectCenteredIcon(page: Page) {
  await expect
    .poll(() =>
      page.locator(".arc [data-active] .art").evaluate((icon) => {
        const { left, width } = icon.getBoundingClientRect();
        return Math.abs(
          left + width / 2 - document.documentElement.clientWidth / 2
        );
      })
    )
    .toBeLessThan(1);
}

test("the homepage opens a natural event query and Linux log questions on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const input = page.locator("#home-search");
  const first = page.locator("#home-search-option-0");
  await input.fill("Event 4688");
  await expect(first).toHaveAttribute("href", "/eventlogs/security/4688");
  await input.press("Enter");
  await expect(page).toHaveURL("/eventlogs/security/4688");
  await page.goto("/");
  await input.fill("Where are the Tomcat access logs on Linux?");
  await expect(first).toHaveAttribute("href", "/linux/tomcat-access");
  await first.click();
  await expect(page).toHaveURL("/linux/tomcat-access");
  await expect(page.locator("main")).toContainText("localhost_access_log");
  await expect(page.locator("#query-CATALINA_BASE")).toBeVisible();
  await expect(page.locator(".query-result:visible pre")).toContainText(
    "/var/lib/tomcat10/logs"
  );
  await page.goto("/linux?category=web-and-application-logs");
  await page.locator("#linux-search").fill("Nginx request ID");
  await page.locator('[data-results] a[href="/linux/request-ids"]').click();
  await expect(page.locator("main a[download]")).toHaveCount(3);
  await expect(page.locator("main")).toContainText("12,157");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
});

test("the featured icons update examples without replacing the search query", async ({
  page,
}) => {
  await page.goto("/");
  const arc = page.getByRole("navigation", { name: "Featured artifacts" });
  const input = page.locator("#home-search");
  const examples = page.locator("[data-examples]:visible");
  const linux = arc.getByRole("link", { name: "Linux artifacts" });
  await expect(page.locator(".motion")).toBeHidden();
  await expectLargerIcon(page, "ai-framework");
  await linux.hover();
  await expectLargerIcon(page, "linux");
  await expect(examples.getByRole("link")).toHaveText([
    "SSH logins",
    "Cron",
    "Journal",
    "sudo",
  ]);
  await expect(input).toHaveAttribute("placeholder", /\/var\/log\/auth\.log/u);
  await input.fill("auth.log");
  const cloud = arc.getByRole("link", { name: "Cloud artifacts" });
  await cloud.hover();
  await expect(cloud).toHaveAttribute("href", "/cloud");
  await expect(examples.getByRole("link")).toHaveText([
    "CloudTrail",
    "Entra sign-ins",
    "BigQuery",
    "S3 access",
  ]);
  await expect(input).toHaveValue("auth.log");
  await input.press("Escape");
  await linux.press("ArrowRight");
  const docker = arc.getByRole("link", { name: "Container artifacts" });
  await expect(docker).toBeFocused();
  await expectLargerIcon(page, "containers");
  await expect(
    examples.getByRole("link", { name: "Docker events", exact: true })
  ).toHaveAttribute("href", "/containers/docker-events");
  await docker.press("Enter");
  await expect(page).toHaveURL("/containers");
  await page.goBack();
  await arc.getByRole("link", { name: "Kubernetes artifacts" }).hover();
  await examples.getByRole("link", { name: "API audit logs" }).click();
  await expect(page).toHaveURL("/kubernetes/api-audit");
});

test("the AI Framework hero icon links to the directory and suggests real profiles", async ({
  page,
}) => {
  await page.goto("/");
  const arc = page.getByRole("navigation", { name: "Featured artifacts" });
  const robot = arc.getByRole("link", { name: "AI Framework" });
  await expect(robot).toHaveAttribute("href", "/ai-framework");
  await expect
    .poll(() =>
      robot
        .locator("img")
        .evaluate((image: HTMLImageElement) => image.naturalWidth)
    )
    .toBeGreaterThan(0);
  await expectLargerIcon(page, "ai-framework");
  await robot.focus();
  const examples = page.getByRole("navigation", {
    name: "Examples for AI Framework",
  });
  await expect(examples.getByRole("link")).toHaveText([
    "ARTEX",
    "Strix",
    "Cairn",
    "PentAGI",
  ]);
  await expect(examples.getByRole("link").first()).toHaveAttribute(
    "href",
    "/ai-framework/artex"
  );
  await expect(examples.getByRole("link", { name: "Cairn" })).toHaveAttribute(
    "href",
    "/ai-framework/cairn"
  );
  await expect(page.locator("#home-search")).toHaveAttribute(
    "placeholder",
    /ARTEX/u
  );
  await robot.press("Enter");
  await expect(page).toHaveURL("/ai-framework");
  await expect(
    page.getByRole("link", { name: /Browse \d+ target hunts/u })
  ).toBeVisible();
});

for (const width of [1255, 641, 375, 320]) {
  test(`registry suggestions fit beside the pause button at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Pause animation" })
    ).toBeVisible();
    await page.locator('[data-topic="registry"]').focus();
    const examples = page.getByRole("navigation", {
      name: "Examples for Windows registry",
    });
    const link = examples.getByRole("link", { name: "AppCompatCache" });
    await expect(link).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await examples.evaluate((nav) => nav.scrollWidth <= nav.clientWidth)
    ).toBe(true);
    expect(
      await link.evaluate((item) => {
        const text = document.createRange();
        text.selectNodeContents(item.lastChild ?? item);
        return (
          text.getClientRects().length === 1 &&
          item.scrollWidth <= item.clientWidth
        );
      })
    ).toBe(true);
  });
}

test("the glow follows the focused icon with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const arc = page.getByRole("navigation", { name: "Featured artifacts" });
  const warmth = async () => {
    // Sample the same area without the icons or labels tinting the result.
    const field = await arc.screenshot({
      style: ".hero-inner { opacity: 0 }",
    });
    const [red, , blue] = await sharp(field)
      .resize(1, 1, { fit: "fill" })
      .raw()
      .toBuffer();
    return red - blue;
  };
  await arc.getByRole("link", { name: "Windows artifacts" }).focus();
  await expect.poll(warmth).toBeLessThan(0);
  await arc.getByRole("link", { name: "Prefetch" }).focus();
  await expect.poll(warmth).toBeGreaterThan(0);
});

test("below-the-fold sections reveal on entry and stay visible with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1350, height: 700 });
  await page.goto("/");
  const activities = page.locator("#activities");
  await expect(activities).not.toBeInViewport();
  await expect(activities).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const supportsReveal = await page.evaluate(() =>
    CSS.supports("(animation-timeline: view()) and (animation-range: entry)")
  );
  await expect(activities).toHaveCSS("opacity", supportsReveal ? "0" : "1");
  await activities.scrollIntoViewIfNeeded();
  await expect(activities).toHaveCSS("opacity", "1");
});

test("the icons rotate left and pause for reading, input and reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const active = page.locator("[data-examples]:visible");
  const heading = page.locator(".hero h1");
  const pause = page.getByRole("button", { name: "Pause animation" });
  await expect(pause).toBeVisible();
  const glow = page.locator("evidence-field");
  await expect(glow).toHaveCSS("animation-play-state", "running", {
    pseudo: "before",
  });
  const arc = page.locator(".arc");
  const icons = arc.locator("[data-topic]");
  await expect(arc).toHaveAttribute("data-playing", "");
  await expectLargerIcon(page, "ai-framework");
  const robot = arc.locator('[data-detail="ai-framework"]');
  await expect(robot).not.toHaveCSS("animation-name", "none");
  await expect(robot).toHaveCSS("animation-iteration-count", "1");
  const topics = () =>
    icons.evaluateAll((items) => items.map((item) => item.dataset.topic));
  // The links change slots. The arc, suggestions and pause button stay put.
  const targets = () =>
    page
      .locator("[data-topic], [data-examples]:visible a, .motion")
      .evaluateAll((links) =>
        links.map((link) => {
          const { x, y, width, height } = link.getBoundingClientRect();
          return [x, y, width, height];
        })
      );
  const initial = await targets();
  const order = await topics();
  await pause.click();
  await expect(glow).toHaveCSS("animation-play-state", "paused", {
    pseudo: "before",
  });
  await expect(arc).not.toHaveAttribute("data-playing", "");
  await expect(robot).toHaveCSS("animation-name", "none");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "ai-framework");
  expect(await topics()).toEqual(order);
  await page.getByRole("button", { name: "Play animation" }).click();
  await expect(arc).toHaveAttribute("data-playing", "");
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "linux");
  await expect(page.locator("#home-search")).toHaveAttribute(
    "placeholder",
    /\/var\/log\/auth\.log/u
  );
  expect(await topics()).toEqual([...order.slice(1), ...order.slice(0, 1)]);
  await expect.poll(targets).toEqual(initial);
  await expectCenteredIcon(page);
  await expectLargerIcon(page, "linux");
  await active.getByRole("link", { name: "SSH logins" }).hover();
  await expect(arc).not.toHaveAttribute("data-playing", "");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "linux");
  await heading.hover();
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "containers");
  await expect.poll(targets).toEqual(initial);
  await expectCenteredIcon(page);
  await expectLargerIcon(page, "containers");
  await page.locator("#home-search").click();
  await expect(arc).not.toHaveAttribute("data-playing", "");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "containers");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      arc.evaluate((el) => el.getAnimations({ subtree: true }).length)
    )
    .toBe(0);
  await expect(pause).toBeHidden();
  await expect(glow).toHaveCSS("animation-name", "none", { pseudo: "before" });
  await heading.click();
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "containers");
  expect(await topics()).toEqual([...order.slice(2), ...order.slice(0, 2)]);
  await icons.first().press("ArrowLeft");
  await expect(icons.last()).toBeFocused();
  await expect(active).toHaveAttribute("data-examples", "cloud");
  await expectLargerIcon(page, "cloud");
});

test.describe("mobile carousel", () => {
  test.use({
    hasTouch: true,
    reducedMotion: "no-preference",
    viewport: { width: 393, height: 738 },
  });

  test("icons rest between steps and resume rotating after the menu closes", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/");
    const arc = page.locator(".arc");
    const active = page.locator("[data-examples]:visible");
    await expect(arc).toHaveAttribute("data-playing", "");
    await expect(arc.locator(".art")).toHaveCount(9);
    await expectLargerIcon(page, "ai-framework");
    // Let selection transitions finish naturally while rejecting endless motion.
    expect(
      await arc.evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .some(
            (animation) => animation.effect?.getTiming().iterations === Infinity
          )
      )
    ).toBe(false);
    await page.getByRole("button", { name: "Open navigation menu" }).tap();
    await expect(
      page.locator(".nav-drawer .nav-entry a").first()
    ).toHaveAttribute("href", "/ai-framework");
    await expect(arc).not.toHaveAttribute("data-playing", "");
    await page.clock.fastForward(6000);
    await expect(active).toHaveAttribute("data-examples", "ai-framework");
    await page.getByRole("button", { name: "Close navigation menu" }).tap();
    await expect(arc).toHaveAttribute("data-playing", "");
    await page.clock.fastForward(5100);
    await expect(active).toHaveAttribute("data-examples", "linux");
    await expectLargerIcon(page, "linux");
    await expectCenteredIcon(page);
  });
});

test("global search suspends the spotlight until the dialog closes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const arc = page.locator(".arc");
  const active = page.locator("[data-examples]:visible");
  await expect(page.locator(".motion")).toBeVisible();
  await page.getByRole("button", { name: "Open search dialog" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(arc).not.toHaveAttribute("data-playing", "");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "ai-framework");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  // The dialog becomes hidden before its close event restarts the carousel.
  await expect(arc).toHaveAttribute("data-playing", "");
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "linux");
});

test("the library links published sources and the cloud storage guide", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const library = nav.getByRole("button", { name: "Library" });
  await library.press("Enter");
  await expect(nav.getByRole("link").first()).toHaveAttribute(
    "href",
    "/ai-framework"
  );
  const linux = nav.getByRole("link", { name: "Linux artifacts" });
  await expect(linux).toHaveAttribute("href", "/linux");
  await expect(linux).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Cloud", exact: true })
  ).toHaveAttribute("href", "/cloud");
  await page.keyboard.press("Escape");
  await expect(linux).toBeHidden();

  await expect(page.locator('.landing-cards a[href="/cloud"]')).toContainText(
    "AWS"
  );
  await nav.getByRole("link", { name: "By activity" }).click();
  await expect(
    page.getByRole("heading", { name: "Find evidence by activity" })
  ).toBeInViewport();
  await page
    .getByRole("group", { name: "Find evidence by activity" })
    .getByText("Cloud storage", { exact: true })
    .click();
  await expect(
    page.locator('#guide-cloud-storage a[href="/cloud/gcp-storage"]')
  ).toBeVisible();

  await library.click();
  await linux.click();
  await expect(page).toHaveURL("/linux");
  await page.locator("#linux-search").fill("/var/log/secure");
  const results = page.locator('[data-results="linux"]');
  await results.locator('a[href="/linux/ssh-logins"]').click();
  await expect(
    page.getByRole("heading", { name: "SSH authentication" })
  ).toBeVisible();
  await expect(page.locator(".query-result:visible")).toContainText(
    "journalctl"
  );
  await page.getByRole("radio", { name: "Offline" }).check();
  await expect(page.locator(".query-result:visible")).toContainText("grep -E");
});

for (const width of [1440, 768, 393, 320]) {
  test(`evenly spaced targets leave room for the enlarged icon at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const arc = page.getByRole("navigation", { name: "Featured artifacts" });
    const heading = page.getByRole("heading", {
      name: "Digital forensics, explained.",
    });
    const link = arc.getByRole("link", { name: "Windows registry" });
    const slots = () =>
      arc
        .locator("[data-topic]")
        .evaluateAll((links) =>
          links.map((item) => item.getBoundingClientRect().left)
        );
    const initial = await slots();
    const steps = initial.slice(1).map((x, i) => x - initial[i]);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThanOrEqual(1);
    await expectLargerIcon(page, "ai-framework");
    await expectCenteredIcon(page);
    const checkSpacing = async () => {
      const boxes = await arc
        .locator(".art")
        .evaluateAll((items) =>
          items.map((item) => item.getBoundingClientRect().toJSON())
        );
      expect(boxes).toHaveLength(9);
      const gaps = boxes.slice(1).map((box, i) => box.left - boxes[i].right);
      expect(Math.min(...gaps)).toBeGreaterThan(steps[0] / 5);
      return boxes;
    };
    await checkSpacing();
    await link.hover();
    await expectLargerIcon(page, "registry");
    expect(await slots()).toEqual(initial);
    const label = link.locator(".topic-label");
    await expect(label).toHaveCSS("opacity", "1");
    const caption = await label.evaluate((el) =>
      el.getBoundingClientRect().toJSON()
    );
    const top = await heading.evaluate((el) => el.getBoundingClientRect().top);
    expect(caption.bottom).toBeLessThan(top);
    const icons = await checkSpacing();
    for (const icon of icons) {
      expect(icon.left).toBeGreaterThanOrEqual(0);
      expect(icon.right).toBeLessThanOrEqual(width);
      expect(icon.bottom).toBeLessThan(top);
      expect(
        icon.right <= caption.left ||
          icon.left >= caption.right ||
          icon.bottom <= caption.top ||
          icon.top >= caption.bottom
      ).toBe(true);
    }
  });

  test(`the library keeps all links in reading order at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const cards = page.locator(".landing-cards a");
    await expect(cards).toHaveCount(10);
    await expect(cards.first()).toHaveAttribute("href", "/ai-framework");
    await expect(cards.first()).toContainText(/\d+ target hunts/u);
    const boxes = await cards.evaluateAll((links) =>
      links.map((link) => link.getBoundingClientRect().toJSON())
    );
    expect(boxes[0].width).toBeGreaterThan(boxes[1].width);
    for (const [index, box] of boxes.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      const previous = boxes[index - 1];
      if (previous) {
        expect(
          box.top > previous.top ||
            (box.top === previous.top && box.left >= previous.right)
        ).toBe(true);
      }
    }
    const cloud = page.locator('.landing-cards a[href="/cloud"]');
    await expect(cloud).toBeVisible();
    if (width === 320) {
      await cloud.press("Enter");
      await expect(page).toHaveURL("/cloud");
    }
  });
}

test("the hero pattern fades before both edges on an ultrawide display", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto("/");

  // Measure the brightest part of the curved horizon in each column.
  const field = await page.locator("evidence-field").screenshot({
    style: `
      body, .hero { background: black !important }
      .hero-inner, evidence-field::before, evidence-field::after { visibility: hidden }
      evidence-field { background: white !important; opacity: 1 !important }
    `,
  });
  const { data, info } = await sharp(field)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const peak = (column: number) => {
    let brightest = 0;
    for (let i = column; i < data.length; i += info.width) {
      brightest = Math.max(brightest, data[i]);
    }
    return brightest;
  };
  expect(peak(0)).toBeLessThan(5);
  expect(peak(info.width - 1)).toBeLessThan(5);
  expect(peak(Math.floor(info.width / 2))).toBeGreaterThan(200);
});

test("arrow keys select an activity and Tab reaches its evidence", async ({
  browserName,
  page,
}) => {
  await page.goto("/");
  const guide = page.getByRole("group", { name: "Find evidence by activity" });
  await guide.getByRole("radio", { name: "Execution" }).press("ArrowDown");
  await expect(guide.getByRole("radio", { name: "File access" })).toBeChecked();
  await expect(guide.getByText("Did this program run?")).toBeHidden();
  // On macOS WebKit, Option-Tab includes links in the focus order.
  const linkTab = browserName === "webkit" && process.platform === "darwin";
  await page.keyboard.press(linkTab ? "Alt+Tab" : "Tab");
  const link = guide.getByRole("link", { name: /^Jump Lists/u });
  await expect(link).toBeFocused();
  await link.press("Enter");
  await expect(page).toHaveURL("/artifact/jumplists");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(guide.getByRole("radio", { name: "File access" })).toBeChecked();
  await expect(link).toBeVisible();
});

test("the desktop footer balances reference links across two columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1255, height: 800 });
  await page.goto("/");
  const links = page
    .getByRole("contentinfo")
    .getByRole("navigation", { name: "Reference" })
    .getByRole("link");
  await expect(links).toHaveCount(9);
  const columns = await links.evaluateAll((items) =>
    items.map((item) => item.getBoundingClientRect().left)
  );
  expect(new Set(columns.slice(0, 5)).size).toBe(1);
  expect(new Set(columns.slice(5)).size).toBe(1);
  expect(columns[5]).toBeGreaterThan(columns[0]);
});

test.describe("mobile landing page without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

  test("the guide and footer keep their links usable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-topic=linux]")).toHaveAttribute(
      "href",
      "/linux"
    );
    await expect(page.locator(".motion")).toBeHidden();
    const suggestions = page.getByRole("navigation", {
      name: "Examples for AI Framework",
    });
    await expect(suggestions.getByRole("link")).toHaveCount(4);
    await expect(
      suggestions.getByRole("link", { name: "PentAGI" })
    ).toHaveAttribute("href", "/ai-framework/pentagi");
    const guide = page.getByRole("group", {
      name: "Find evidence by activity",
    });
    await guide.getByText("Network", { exact: true }).click();
    await expect(
      guide.getByRole("link", { name: /^Sysmon 3/u })
    ).toHaveAttribute("href", "/eventlogs/sysmon/3");
    await expect(guide.getByRole("link")).toHaveCount(5);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/dashboard?view=saved"
    );
    const links = await guide.or(footer).getByRole("link").all();
    const bounds = await Promise.all(links.map((link) => link.boundingBox()));
    for (const box of bounds) {
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect(box && box.x + box.width).toBeLessThanOrEqual(360);
    }
    await footer.getByRole("link", { name: "Back to top" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  });
});
