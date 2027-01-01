// @ts-check

import { availableParallelism } from "node:os";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import pkg from "./package.json" with { type: "json" };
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

  // A single catalog can contain hundreds of links. Avoid preloading full
  // documents as the pointer crosses those rows or keyboard focus moves.
  prefetch: false,
  scopedStyleStrategy: "class",
  trailingSlash: "never",

  vite: {
    // Keep the CDN and offline editor on the same release without shipping
    // the whole dependency manifest to the converter.
    define: {
      "import.meta.env.MONACO_VERSION": JSON.stringify(
        pkg.dependencies["monaco-editor"]
      ),
    },
    build: {
      reportCompressedSize: false,
    },
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              // Group the header's static imports, leaving Quick find and
              // the app icon index behind their dynamic imports.
              codeSplitting: {
                groups: [
                  { name: "shell", test: /\/layout\/headerControls\.ts$/u },
                  // Both are tiny shared dependencies of the table and copy
                  // controls. Avoid an extra round trip after loading the table.
                  {
                    name: "actions",
                    test: /\/(?:lib\/analytics|ui\/scrollFrame)\.ts$/u,
                  },
                  { name: "react", test: /\/node_modules\/react(?:-dom)?\//u },
                ],
              },
            },
          },
        },
      },
    },
    optimizeDeps: {
      // Avoid a second optimization pass that invalidates modules on first load.
      include: ["lucide-react", "astro/virtual-modules/transitions-*.js"],
    },
    plugins: [tailwindcss()],
    worker: { format: "es" },
  },
});
