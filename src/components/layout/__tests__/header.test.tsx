import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { findingKinds, frameworks, kinds } from "@/lib/frameworks";
import { DASHBOARD_ITEM, NAV_ITEMS } from "@/lib/navigation";

import { Header } from "../Header";
import { librarySections } from "../librarySections";

it("lists every AI evidence type and counts findings in each applicable category", () => {
  const findings = frameworks.flatMap((p) => p.findings);
  expect(librarySections.get("ai-framework")).toEqual(
    kinds.map((kind) => ({
      name: kind,
      path: `/ai-framework?category=${kind.toLowerCase()}`,
      count: findings.filter((f) => findingKinds(f).includes(kind)).length,
    }))
  );
});

describe.each(["/", "/artifact/prefetch"])("initial header at %s", (path) => {
  const html = renderToStaticMarkup(
    <Header collection={false} currentPath={path} />
  );

  it("opens and closes a labelled menu with native HTML controls", () => {
    const trigger = html.match(
      /<button[^>]+aria-label="Open navigation menu"[^>]*>/u
    )?.[0];
    const drawer = html.match(/<dialog[^>]*>.*?<\/dialog>/su)?.[0];
    const id = drawer?.match(/\bid="(?<id>[^"]+)"/u)?.groups?.id;
    expect(id).toBeTruthy();
    expect(trigger).toContain(`commandfor="${id}"`);
    expect(trigger).toContain('command="show-modal"');
    expect(trigger).toContain(`aria-controls="${id}"`);
    expect(drawer).toContain('aria-label="Navigation"');
    expect(drawer).toContain('<form method="dialog">');
    expect(drawer).toContain('aria-label="Close navigation menu"');
  });

  it("renders a single navigation tree for the sidebar and drawer", () => {
    expect(html.match(/class="rail-links"/gu)).toHaveLength(1);
    const navigation = html.match(
      /<nav [^>]*class="rail-links".*?<\/nav>/su
    )?.[0];
    expect(navigation).toContain('<summary class="nav-disclosure">');
    expect(navigation).toContain("Shell activity");
    for (const { href } of [DASHBOARD_ITEM, ...NAV_ITEMS]) {
      expect(navigation).toContain(`href="${href}"`);
    }
  });

  it("defers hidden navigation icons and skips React image preloads", () => {
    const icons = html.match(
      /<img[^>]+src="\/(?:sources|categories)\/[^>]+>/gu
    );
    expect(icons?.length).toBeGreaterThan(0);
    for (const icon of icons ?? []) {
      expect(icon).toContain('loading="lazy"');
    }
    expect(html).not.toMatch(/<link[^>]+href="\/(?:sources|categories)\//u);
  });
});
