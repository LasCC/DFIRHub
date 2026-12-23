import type { APIRoute } from "astro";

import {
  PYODIDE_CDN_BASE,
  PYODIDE_VERSION,
  PYTHON_STDLIB_PATH,
  SIGMA_PACKAGES_PATH,
} from "../lib/sigma/worker/pyodide-packages";

const script = `// Cache only versioned Python assets. Cached HTML could reference missing chunks after a deploy.
// Bump the prefix version if the set of cacheable URLs changes.
const CACHE_VERSION = "v7-${PYODIDE_VERSION}";
const CACHE_PREFIX = "dfirhub-pyodide-";
const PYODIDE_CACHE = CACHE_PREFIX + CACHE_VERSION;

const PYODIDE_CDN = ${JSON.stringify(PYODIDE_CDN_BASE)};
const PYPI_CDN = "https://files.pythonhosted.org/";
const SIGMA_PACKAGES_PATH = ${JSON.stringify(SIGMA_PACKAGES_PATH)};
const PYTHON_STDLIB = ${JSON.stringify(PYTHON_STDLIB_PATH)};

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== PYODIDE_CACHE)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  const isSigmaWheel =
    url.origin === self.location.origin &&
    url.pathname.startsWith(SIGMA_PACKAGES_PATH) &&
    url.pathname.length > SIGMA_PACKAGES_PATH.length + 4 &&
    url.pathname.endsWith(".whl");
  if (
    url.href.startsWith(PYODIDE_CDN) ||
    url.href.startsWith(PYPI_CDN) ||
    isSigmaWheel ||
    (url.origin === self.location.origin && url.pathname === PYTHON_STDLIB)
  ) {
    event.respondWith(
      caches.open(PYODIDE_CACHE).then((cache) =>
        cache.match(event.request).then(
          (cached) =>
            cached ||
            fetch(event.request).then((response) => {
              if (response.ok) {
                cache.put(event.request, response.clone());
              }
              return response;
            })
        )
      )
    );
  }
});
`;

export const GET: APIRoute = () =>
  new Response(script, {
    headers: { "Content-Type": "application/javascript; charset=utf-8" },
  });
