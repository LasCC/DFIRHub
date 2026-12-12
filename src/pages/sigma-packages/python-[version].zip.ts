import type { APIRoute } from "astro";
import { loadPyodide } from "pyodide";

import compileStdlib from "../../lib/sigma/python/compile_stdlib.py?raw";
import { PYODIDE_VERSION } from "../../lib/sigma/worker/pyodide-packages";

export const getStaticPaths = () => [{ params: { version: PYODIDE_VERSION } }];

export const GET: APIRoute = async () => {
  const pyodide = await loadPyodide();
  pyodide.runPython(compileStdlib);
  const archive = pyodide.FS.readFile("/tmp/stdlib.zip");
  return new Response(new Uint8Array(archive), {
    headers: { "Content-Type": "application/zip" },
  });
};
