import { createHash } from "node:crypto";
import { readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";
import sharp from "sharp";

// Both Astro templates and hydrated React pick icons at runtime. Share a small
// version index between them so the browser only downloads visible artwork.
export function applicationIcons(): AstroIntegration {
  const assets = new Map<string, Buffer>();

  return {
    name: "application-icons",
    hooks: {
      "astro:config:setup": async ({ command, config, updateConfig }) => {
        if (command !== "build") {
          return;
        }
        const directory = new URL("apps/", config.publicDir);
        const names = (await readdir(directory))
          .filter((file) => file.endsWith(".png"))
          .toSorted();
        const versions = await Promise.all(
          names.map(async (file) => {
            const image = sharp(fileURLToPath(new URL(file, directory)));
            const name = file.slice(0, -4);
            const [full, small] = await Promise.all([
              image.clone().webp({ lossless: true }).toBuffer(),
              image
                .clone()
                .resize(48, 48, { fit: "inside", withoutEnlargement: true })
                .webp({ lossless: true })
                .toBuffer(),
            ]);
            const version = createHash("sha256")
              .update(full)
              .update(small)
              .digest("base64url")
              .slice(0, 12);
            assets.set(name + "." + version + ".webp", full);
            assets.set(name + "." + version + ".48.webp", small);
            return [name, version];
          })
        );
        updateConfig({
          vite: {
            define: {
              "import.meta.env.DFIRHUB_APP_ICONS": JSON.stringify(
                Object.fromEntries(versions)
              ),
            },
          },
        });
      },
      "astro:build:done": async ({ dir }) => {
        await Promise.all(
          Array.from(assets, ([name, data]) =>
            writeFile(new URL("apps/" + name, dir), data)
          )
        );
        assets.clear();
      },
    },
  };
}
