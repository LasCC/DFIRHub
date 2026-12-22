// @ts-check

import path from "node:path";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { eventLogRedirects } from "./src/integrations/eventLogRedirects.ts";
import { serializePage } from "./src/integrations/sitemap.ts";
import { SITE_URL } from "./src/lib/site.ts";

const __dirname = import.meta.dirname;

// https://astro.build/config
export default defineConfig({
  // Emit flat .html files (e.g. dist/converter.html) rather than directory
  // indices (dist/converter/index.html). Combined with trailingSlash: "never"
  // this avoids a Netlify edge canonicalization loop: directory indices
  // canonicalize to the trailing-slash form, which the netlify.toml rules
  // force back to no-slash, producing ERR_TOO_MANY_REDIRECTS on /converter,
  // /artifacts, and /collections.
  build: {
    format: "file",
  },

  integrations: [
    eventLogRedirects(),
    react(),
    sitemap({
      filter: (page) => !page.includes("?"),
      serialize: serializePage,
    }),
  ],

  output: "static",

  site: SITE_URL,

  trailingSlash: "never",

  vite: {
    build: {
      rollupOptions: {
        external: ["/pagefind/pagefind.js"],
      },
    },
    optimizeDeps: {
      // Avoid a second optimization pass that invalidates modules on first load.
      include: [
        "lucide-react",
        "cmdk",
        // The converter loads this from its worker after the initial scan.
        "promise-worker/register",
        "astro/virtual-modules/transitions-*.js",
      ],
    },
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    worker: { format: "es" },
  },
});
