import { describe, expect, it, vi } from "vitest";

import { runPagefindSearch } from "../pagefindClient";

const result = (title: string, kind = "Artifact", aliases = "") => ({
  id: title,
  data: vi.fn().mockResolvedValue({
    excerpt: "",
    meta: { title, kind, aliases },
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

  describe.each([true, false])(
    "event aliases with appended provider titles = %s",
    (appendTitle) => {
      const event = (id: number, title: string, keywords: string) =>
        result(
          `Event ID ${id}: ${title}`,
          "EventLog",
          `Windows Event ID ${id} ${keywords}${appendTitle ? ` ${title}` : ""}`
        );
      const security = event(
        4625,
        "Failed logon",
        "Security failed login sign-in failure attempts"
      );
      const sql = event(18_456, "MSSQLSERVER Login failed", "Application");
      it.each([
        ["Where can I see failed logins on Windows?", security, sql],
        ["Windows login failed", security, sql],
        ["Where can I see failed logins on SQL Server?", sql, security],
        ["Windows SQL Server failed logins", sql, security],
      ] as const)(
        "ranks the requested source for %s",
        async (query, expected, other) => {
          const pagefind = {
            debouncedSearch: vi
              .fn()
              .mockResolvedValue({ results: [other, expected] }),
            filters: vi.fn(),
          };
          const outcome = await runPagefindSearch(pagefind, {
            query,
            category: null,
            debounceTimeoutMs: 0,
            limit: 10,
          });
          expect(outcome?.hits[0].id, query).toBe(expected.id);
        }
      );
    }
  );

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
