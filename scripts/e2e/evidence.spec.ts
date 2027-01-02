import { globSync, readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { load } from "js-yaml";

import type { EvidenceArtifact } from "../../src/lib/evidence";
import { SITE_URL } from "../../src/lib/site";
import { clipboard, trackClipboard } from "./clipboard";

function readArtifact(file: string) {
  return load(readFileSync(file, "utf-8")) as Pick<
    EvidenceArtifact,
    "name" | "slug" | "offline" | "live" | "locations"
  >;
}

const locationLabels = {
  api: "API",
  config: "Configuration",
  export: "Export",
  file: "File",
  journal: "Journal",
};

// Check every guide against its YAML without running page scripts for each one.
for (const platform of ["containers", "kubernetes", "cloud"]) {
  test(`all ${platform} guides publish their original locations and commands`, async ({
    page,
  }) => {
    const artifacts = globSync(`src/content/${platform}/**/*.{yaml,yml}`).map(
      readArtifact
    );
    expect(artifacts.length).toBeGreaterThan(0);
    const paths = artifacts.map(({ slug }) => `/${platform}/${slug}`);
    await page.goto(`/${platform}`);
    const pages = await page.evaluate(async (urls) => {
      const parser = new DOMParser();
      return Promise.all(
        urls.map(async (url) => {
          const response = await fetch(url);
          if (!response.ok) {
            throw new Error(`${url} returned ${response.status}`);
          }
          const doc = parser.parseFromString(
            await response.text(),
            "text/html"
          );
          return {
            name: doc.querySelector("main h1")?.textContent.trim(),
            canonical: doc
              .querySelector('link[rel="canonical"]')
              ?.getAttribute("href"),
            labels: Array.from(
              doc.querySelectorAll('[data-copy-label="Location"] strong'),
              (el) => el.textContent.trim()
            ),
            locations: doc
              .querySelector('[data-copy-label="Locations"]')
              ?.getAttribute("data-copy"),
            methods: Array.from(
              doc.querySelectorAll<HTMLInputElement>(
                'input[name="query-method"]'
              ),
              (radio) => [radio.labels?.[0]?.textContent.trim(), radio.checked]
            ),
            commands: Array.from(
              doc.querySelectorAll(
                '.query-formats [data-copy-label="Command"]'
              ),
              (el) => el.getAttribute("data-copy")
            ),
          };
        })
      );
    }, paths);

    for (const [i, { name, locations, live, offline }] of artifacts.entries()) {
      expect(pages[i], paths[i]).toEqual({
        name,
        canonical: SITE_URL + paths[i],
        labels: locations.map(({ kind }) => locationLabels[kind]),
        locations: locations.map(({ locator }) => locator).join("\n"),
        methods: live
          ? [
              ["Live", true],
              ["Offline", false],
            ]
          : [["Offline", true]],
        commands: live ? [live.command, offline.command] : [offline.command],
      });
    }
  });
}

// Cover both query modes, offline-only guides, file paths and long mobile content.
for (const file of [
  "containers/podman/podman-quadlet",
  "kubernetes/node/static-pods",
  "kubernetes/control-plane/api-audit",
  "kubernetes/storage/volume-snapshots",
  "kubernetes/accounts/pod-identity",
  "cloud/gcp/gcp-delegation",
]) {
  const artifact = readArtifact(`src/content/${file}.yaml`);
  const path = `/${file.split("/")[0]}/${artifact.slug}`;
  test(`${path} copies the published locations and commands on mobile`, async ({
    page,
  }) => {
    await trackClipboard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page
      .getByRole("button", { name: "Copy locations to clipboard" })
      .click();
    await expect
      .poll(() => clipboard(page))
      .toBe(artifact.locations.map(({ locator }) => locator).join("\n"));
    const panel = page.locator(".query-formats");
    const methods = panel.getByRole("radio");
    await expect(methods).toHaveCount(artifact.live ? 2 : 1);
    await expect(methods.first()).toHaveAccessibleName(
      artifact.live ? "Live" : "Offline"
    );
    await expect(methods.first()).toBeChecked();
    const checkCommand = async (command: string) => {
      await panel
        .getByRole("button", { name: "Copy command to clipboard" })
        .click();
      await expect.poll(() => clipboard(page)).toBe(command);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(390);
    };
    if (artifact.live) {
      await checkCommand(artifact.live.command);
      await panel.getByRole("radio", { name: "Offline" }).check();
    }
    await checkCommand(artifact.offline.command);
  });
}
