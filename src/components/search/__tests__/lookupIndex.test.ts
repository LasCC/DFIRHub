import { describe, expect, it } from "vitest";

import type { HomeSearchItem } from "@/lib/homeSearch";
import { SITE_URL } from "@/lib/site";

import { searchDevIndex, searchLookupIndex } from "../lookupIndex";
import { getReferenceCopy } from "../searchActions";

const index: HomeSearchItem[] = [
  {
    k: "Collection",
    n: "Execution",
    h: "/artifact/execution",
    w: "",
    t: "Prefetch",
    detail: { category: "Compound", pathCount: 6 },
  },
  {
    k: "Artifact",
    n: "Prefetch",
    h: "/artifact/prefetch",
    w: "C:\\Windows\\Prefetch\\*.pf",
    t: "Windows",
    detail: { category: "Windows", pathCount: 2 },
  },
  {
    k: "Event",
    n: "4624 Successful logon",
    h: "/eventlogs/security/4624",
    w: "Security.evtx",
    t: "4624 Security",
    detail: { category: "Event log", pathCount: 27 },
  },
];

const request = {
  category: null,
  debounceTimeoutMs: 120,
  limit: 1,
  query: "Prefetch",
};

describe("lookup index", () => {
  it("ranks primary keywords ahead of incidental field mentions", () => {
    const native = { ...index[0], n: "Kubernetes", t: "auditID audit stage" };
    const hosted = {
      ...index[0],
      n: "Amazon EKS",
      t: "CloudWatch logs auditID",
    };
    expect(searchLookupIndex([hosted, native], "auditid")).toEqual([
      native,
      hosted,
    ]);
  });

  it("ranks names ahead of member references and searches evidence paths", () => {
    expect(searchLookupIndex(index, "prefetch")).toEqual([index[1], index[0]]);
    expect(searchLookupIndex(index, "*.pf")).toEqual([index[1]]);
  });

  it("applies dev scopes before limiting hits and keeps the original counts", () => {
    const scoped = searchDevIndex(index, { ...request, kind: "Collection" });
    expect(scoped.kindCounts).toEqual({ Artifact: 1, Collection: 1 });
    expect(scoped.categoryCounts).toEqual({ Windows: 1, Compound: 1 });
    expect(scoped.hits[0]).toMatchObject({
      title: "Execution",
      pathCount: 6,
    });
    expect(searchDevIndex(index, { ...request, category: "Compound" })).toEqual(
      scoped
    );
    expect(searchDevIndex(index, request).total).toBe(2);
  });

  it("keeps event labels consistent with Pagefind and recent visits", () => {
    const { hits } = searchDevIndex(index, { ...request, query: "4624" });
    expect(hits[0]).toMatchObject({
      title: "Event ID 4624: Successful logon",
      kind: "EventLog",
      location: "Security.evtx",
    });
  });
});

describe("reference copy action", () => {
  it.each([
    ["Artifact", "path", "C:\\Windows\\Prefetch"],
    ["Registry", "key", "HKCU\\Software"],
    ["EventLog", "log file", "Security.evtx"],
  ] as const)("copies the displayed %s location", (kind, label, location) => {
    const item = {
      kind,
      category: "Windows",
      title: "Test",
      location,
      url: "/artifact/test",
    };
    expect(getReferenceCopy(item)).toEqual({ kind, label, value: location });
  });

  it("falls back to the collection link for a blank location", () => {
    const url = "/artifact/kapetriage";
    expect(
      getReferenceCopy({
        kind: "Collection",
        title: "KapeTriage",
        category: "Compound",
        location: " ",
        url,
      })
    ).toEqual({ kind: "link", label: "link", value: SITE_URL + url });
  });

  it("copies a canonical reference link for earlier visits with no location", () => {
    expect(
      getReferenceCopy({
        category: "Windows",
        kind: "Artifact",
        title: "Prefetch",
        url: "/artifact/prefetch.html",
      })
    ).toEqual({
      kind: "link",
      label: "link",
      value: `${SITE_URL}/artifact/prefetch`,
    });
  });
});
