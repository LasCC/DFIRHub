import { constants as fs } from "node:fs";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

// An open tab or a deferred render can request an old chunk after a deploy.
// Count from the first build that retires it, even across several quick pushes.
const GRACE_MS = 24 * 60 * 60 * 1000;
const FINGERPRINTED = /[.-][\w-]{8}\.(?:js|css|woff2|svg|ico|png)$/u;

async function assets(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return new Set(
    entries
      .filter((e) => e.isFile() && FINGERPRINTED.test(e.name))
      .map((e) => e.name)
  );
}

export async function onPostBuild({ constants, utils }) {
  if (process.env.CONTEXT !== "production") return;
  const output = path.join(constants.PUBLISH_DIR, "_astro");
  const cache = path.resolve(constants.PUBLISH_DIR, "../.astro/recent-assets");
  const manifest = path.join(cache, "retired.json");
  try {
    const restored = await utils.cache.restore(cache);
    await mkdir(cache, { recursive: true });
    const previous = restored
      ? JSON.parse(await readFile(manifest, "utf8"))
      : {};
    const current = await assets(output);
    const retired = {};
    const now = Date.now();

    for (const name of await assets(cache)) {
      if (current.has(name)) continue;
      const since = previous[name] ?? now;
      const file = path.join(cache, name);
      if (now - since >= GRACE_MS) {
        await unlink(file);
      } else {
        await copyFile(file, path.join(output, name), fs.COPYFILE_EXCL);
        retired[name] = since;
      }
    }

    // Snapshot only the fresh build. Never renew a restored file's lifetime.
    for (const name of current) {
      await copyFile(path.join(output, name), path.join(cache, name));
    }
    await writeFile(manifest, JSON.stringify(retired));
    await utils.cache.save(cache);
    console.log(
      `Carried over ${Object.keys(retired).length} recent Astro assets`
    );
  } catch (error) {
    // A cold or unavailable cache must not interrupt a valid production build.
    console.warn("Could not retain previous Astro assets", error.message);
  }
}
