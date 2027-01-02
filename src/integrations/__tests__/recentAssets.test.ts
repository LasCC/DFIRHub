import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, expect, it, vi } from "vitest";

import { onPostBuild } from "../../../netlify/plugins/recent-assets/index.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("keeps retired chunks for one day without overwriting current assets or renewing old ones", async (ctx) => {
  vi.stubEnv("CONTEXT", "production");
  vi.spyOn(console, "log").mockImplementation(() => {});
  const root = await mkdtemp(path.join(tmpdir(), "dfirhub-assets-"));
  ctx.onTestFinished(() => rm(root, { recursive: true, force: true }));
  const publish = path.join(root, "dist");
  const output = path.join(publish, "_astro");
  const storage = path.join(root, "storage");
  let saved = false;
  const cache = {
    async restore(dir: string) {
      if (saved) {
        await cp(storage, dir, { recursive: true });
      }
      return saved;
    },
    async save(dir: string) {
      await rm(storage, { recursive: true, force: true });
      await cp(dir, storage, { recursive: true });
      saved = true;
    },
  };
  const now = vi.spyOn(Date, "now");
  async function deploy(hour: number, files: Record<string, string>) {
    now.mockReturnValue(hour * 3_600_000);
    await rm(path.join(root, ".astro"), { recursive: true, force: true });
    await rm(publish, { recursive: true, force: true });
    await mkdir(output, { recursive: true });
    await Promise.all(
      Object.entries(files).map(([file, body]) =>
        writeFile(path.join(output, file), body)
      )
    );
    await onPostBuild({
      constants: { PUBLISH_DIR: publish },
      utils: { cache },
    });
    return (await readdir(output)).toSorted();
  }
  const old = "Header.CCuqp5mP.js";
  const next = "Header.DYxyKwau.js";
  const css = "dashboard.CfD7QNPv.css";
  await deploy(0, {
    [old]: "first",
    [css]: "old",
    "test.html": "html",
    "plain.js": "unhashed",
  });
  expect(await deploy(72, { [next]: "second", [css]: "new" })).toEqual([
    old,
    next,
    css,
  ]);
  expect(await readFile(path.join(output, css), "utf-8")).toBe("new");
  expect(await deploy(95, { [next]: "second" })).toEqual([old, next, css]);
  expect(await deploy(96, { [next]: "second" })).toEqual([next, css]);
  expect(await deploy(120, { [next]: "second" })).toEqual([next]);
});

it("leaves preview builds alone and tolerates a cache outage", async () => {
  const restore = vi.fn().mockRejectedValue(new Error("offline"));
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const build = {
    constants: { PUBLISH_DIR: "dist" },
    utils: { cache: { restore } },
  };
  vi.stubEnv("CONTEXT", "deploy-preview");
  await onPostBuild(build);
  expect(restore).not.toHaveBeenCalled();
  vi.stubEnv("CONTEXT", "production");
  await onPostBuild(build);
  expect(warn).toHaveBeenCalledWith(expect.any(String), "offline");
});
