import { describe, expect, it, vi } from "vitest";

import { runPagefindSearch } from "../pagefindClient";

describe("runPagefindSearch", () => {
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
