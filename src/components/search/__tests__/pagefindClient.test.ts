import { describe, expect, it, vi } from "vitest";

import { runPagefindSearch } from "../pagefindClient";

const result = (title: string, kind = "Artifact") => ({
  id: title,
  data: vi.fn().mockResolvedValue({
    excerpt: "",
    meta: { title, kind },
    url: `/reference/${encodeURIComponent(title)}.html`,
  }),
});

describe("runPagefindSearch", () => {
  it("promotes an exact title without reordering other hits or fetching more fragments", async () => {
    const results = [
      result("Prefetch Status", "Registry"),
      result("ProgramExecution", "Collection"),
      result("Prefetch"),
      result("Amcache"),
    ];
    const outcome = await runPagefindSearch(
      {
        debouncedSearch: vi.fn().mockResolvedValue({ results }),
        filters: vi.fn(),
      },
      {
        category: null,
        query: "  pReFeTcH  ",
        debounceTimeoutMs: 120,
        limit: 3,
      }
    );
    expect(outcome?.hits.map(({ title }) => title)).toEqual([
      "Prefetch",
      "Prefetch Status",
      "ProgramExecution",
    ]);
    expect(outcome?.total).toBe(4);
    expect(results[3].data).not.toHaveBeenCalled();
  });

  it("prefers an exact event ID over longer IDs with the same prefix", async () => {
    const results = [
      result("Event ID 1001: USB Connection", "EventLog"),
      result("Event ID 1: A VHD has been created", "EventLog"),
    ];
    const outcome = await runPagefindSearch(
      {
        debouncedSearch: vi.fn().mockResolvedValue({ results }),
        filters: vi.fn(),
      },
      { category: null, query: "1", debounceTimeoutMs: 120, limit: 10 }
    );
    expect(outcome?.hits[0].title).toBe("Event ID 1: A VHD has been created");
  });

  it("applies the source before limiting results and keeps the unfiltered counts", async () => {
    const kind = { Artifact: 10, Registry: 3 };
    const debouncedSearch = vi.fn().mockResolvedValue({
      results: [],
      totalFilters: { kind },
    });
    const outcome = await runPagefindSearch(
      { debouncedSearch, filters: vi.fn() },
      {
        category: null,
        kind: "Registry",
        query: "run",
        debounceTimeoutMs: 120,
        limit: 10,
      }
    );
    expect(debouncedSearch).toHaveBeenCalledWith(
      "run",
      { filters: { kind: "Registry" } },
      120
    );
    expect(outcome?.kindCounts).toEqual(kind);
  });

  it("sends an exact event selector alongside the active filter", async () => {
    const debouncedSearch = vi.fn().mockResolvedValue({ results: [] });
    await runPagefindSearch(
      { debouncedSearch, filters: vi.fn() },
      {
        category: null,
        kind: "EventLog",
        query: "What is Sysmon Event ID 1?",
        debounceTimeoutMs: 120,
        limit: 10,
      }
    );
    expect(debouncedSearch).toHaveBeenCalledWith(
      "sysmon 1",
      { filters: { kind: "EventLog", eventId: "1" } },
      120
    );
  });

  it("passes the delay separately from category filters", async () => {
    const debouncedSearch = vi.fn().mockResolvedValue({ results: [] });
    const pagefind = { debouncedSearch, filters: vi.fn() };
    const request = { debounceTimeoutMs: 120, limit: 10, query: "4624" };

    await runPagefindSearch(pagefind, { ...request, category: null });
    await runPagefindSearch(pagefind, { ...request, category: "Windows" });

    expect(debouncedSearch).toHaveBeenNthCalledWith(1, "4624", {}, 120);
    expect(debouncedSearch).toHaveBeenNthCalledWith(
      2,
      "4624",
      { filters: { category: "Windows" } },
      120
    );
  });
});
