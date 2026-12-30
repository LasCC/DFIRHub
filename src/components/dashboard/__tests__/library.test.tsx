import type { APIContext } from "astro";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildDirectory } from "@/lib/dashboard";
import { getActivities } from "@/lib/homepage";
import { RESULT_KINDS } from "@/lib/references";
import { getSiteCounts } from "@/lib/siteCounts";
import { GET } from "@/pages/dashboard-data.json";

import {
  filterDirectory,
  firstPage,
  initialQuery,
  needsDirectory,
  PAGE_SIZE,
} from "../directory";
import { ReferenceTable } from "../ReferenceTable";
import { loadDirectory } from "../useDirectory";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dashboard delivery", () => {
  const rows = buildDirectory();
  const initialRows = firstPage(rows);
  const total = rows.length;

  it("renders a navigable first page and the full page count without search data", () => {
    const html = renderToStaticMarkup(
      <ReferenceTable
        initialRows={initialRows}
        total={total}
        activities={getActivities()}
        counts={getSiteCounts()}
      />
    );
    expect(initialRows).toHaveLength(PAGE_SIZE);
    expect(JSON.stringify(initialRows)).not.toMatch(
      /"(?:keywords|otherPaths)":/u
    );
    expect(html.match(/data-artifact-link/gu)).toHaveLength(PAGE_SIZE);
    for (const { url } of rows.slice(0, PAGE_SIZE)) {
      expect(html).toContain(`href="${url}"`);
    }
    for (const { path } of Object.values(RESULT_KINDS)) {
      expect(html).toContain(`href="${path}"`);
    }
    expect(html).toContain(total.toLocaleString("en-US"));
    expect(html).toContain(`aria-label="Page ${Math.ceil(total / PAGE_SIZE)}"`);
    expect(html).toContain("Turn on JavaScript");
  });

  it("only requests missing rows and search fields", () => {
    const first = [rows[0].url];
    const later = [rows[PAGE_SIZE].url];
    expect(needsDirectory(initialRows, initialQuery)).toBe(false);
    expect(needsDirectory(initialRows, initialQuery, [])).toBe(false);
    expect(needsDirectory(initialRows, initialQuery, first)).toBe(false);
    expect(needsDirectory(initialRows, initialQuery, later)).toBe(true);
    const query = { ...initialQuery, q: "Prefetch" };
    expect(needsDirectory(initialRows, query)).toBe(true);
    expect(needsDirectory(initialRows, query, first)).toBe(true);
    expect(needsDirectory(initialRows, query, [])).toBe(false);
    expect(needsDirectory(initialRows, { ...initialQuery, sort: "name" })).toBe(
      true
    );
    expect(
      needsDirectory(initialRows, { ...initialQuery, type: "Linux" })
    ).toBe(true);
    expect(needsDirectory(initialRows, { ...initialQuery, page: 2 })).toBe(
      true
    );
  });

  it("retries failed responses and shares the complete static directory", async () => {
    const fetchData = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json([{ kind: "Unknown" }]))
      .mockImplementation(async () => GET({} as APIContext));
    vi.stubGlobal("fetch", fetchData);
    expect(await loadDirectory()).toBeNull();
    expect(await loadDirectory()).toBeNull();
    const pending = loadDirectory();
    expect(loadDirectory()).toBe(pending);
    const data = await pending;
    expect(data).toEqual(rows);
    expect(await loadDirectory()).toBe(data);
    expect(fetchData).toHaveBeenCalledTimes(3);
    expect(fetchData).toHaveBeenCalledWith("/dashboard-data.json");
    const hits = filterDirectory(data ?? [], {
      ...initialQuery,
      q: "Connection_Trace.txt",
    });
    expect(hits[0]).toMatchObject({
      url: "/artifact/anydesk",
      pathFilter: "Connection_Trace.txt",
    });
  });
});
