// @ts-check

import { availableParallelism } from "node:os";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { applicationIcons } from "./src/integrations/applicationIcons.ts";
import { eventLogRedirects } from "./src/integrations/eventLogRedirects.ts";
import { serializePage } from "./src/integrations/sitemap.ts";
import { SITE_URL } from "./src/lib/site.ts";

export default defineConfig({
  build: {
    // Share cards are CPU-bound. Standard Netlify builders have three CPUs.
    concurrency: Math.min(
      availableParallelism(),
      process.env.NETLIFY === "true" ? 3 : 8
    ),
    // Directory indexes fight Netlify's no-slash redirects.
    format: "file",
    inlineStylesheets: "never",
  },

  integrations: [
    {
      name: "hero-preview",
      hooks: {
        "astro:config:setup": ({ command, injectRoute }) => {
          if (command === "dev") {
            injectRoute({
              pattern: "/heroes/[...design]",
              entrypoint: "./src/components/hero-preview/Preview.astro",
            });
          }
        },
      },
    },
    applicationIcons(),
    eventLogRedirects(),
    react(),
    sitemap({
      filter: (page) => !page.includes("?"),
      serialize: serializePage,
    }),
  ],

  site: SITE_URL,

  trailingSlash: "never",

  vite: {
    build: {
      reportCompressedSize: false,
    },
    optimizeDeps: {
      // Avoid a second optimization pass that invalidates modules on first load.
      include: [
        "lucide-react",
        "cmdk",
        "astro/virtual-modules/transitions-*.js",
      ],
    },
    plugins: [tailwindcss()],
    worker: { format: "es" },
  },
});
