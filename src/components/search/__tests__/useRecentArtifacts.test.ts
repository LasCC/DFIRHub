import { afterEach, describe, expect, it, vi } from "vitest";

import { recentArtifacts } from "../useRecentArtifacts";

const KEY = "dfirhub-recent-artifacts";
const artifact = (title: string) => ({
  category: "Artifacts",
  kind: "Artifact" as const,
  title,
  url: `/artifact/${title}`,
});

function mockStorage() {
  const values: Record<string, string> = {};
  const setItem = vi.fn((key: string, value: string) => {
    values[key] = value;
  });
  const storage = Object.assign(values, {
    getItem: (key: string) => values[key] ?? null,
    removeItem: (key: string) => {
      delete values[key];
    },
    setItem,
  });
  vi.stubGlobal("window", { localStorage: storage });
  return storage;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recent search selections", () => {
  it("keeps both visits when two tabs read the same history before writing", () => {
    const storage = mockStorage();
    storage.setItem.mockImplementationOnce((key, value) => {
      recentArtifacts(artifact("B"));
      storage.setItem(key, value);
    });
    recentArtifacts(artifact("A"));
    expect(recentArtifacts()).toEqual([artifact("B"), artifact("A")]);
  });

  it("trims a full history on the first read after two concurrent visits", () => {
    const storage = mockStorage();
    for (const title of ["E", "D", "C", "B", "A"]) {
      recentArtifacts(artifact(title));
    }
    storage.setItem.mockImplementationOnce((key, value) => {
      recentArtifacts(artifact("F"));
      storage.setItem(key, value);
    });
    recentArtifacts(artifact("G"));
    expect(recentArtifacts()).toEqual(["G", "F", "A", "B", "C"].map(artifact));
    expect(
      Object.keys(storage).filter((key) => key.startsWith(KEY))
    ).toHaveLength(5);
  });

  it("migrates valid legacy entries, skips corrupt records and caps stored visits", () => {
    const storage = mockStorage();
    const legacy = [null, artifact("B"), {}, artifact("B"), artifact("A")];
    storage.setItem(KEY, JSON.stringify(legacy));
    storage.setItem(`${KEY}:broken`, "{");
    expect(recentArtifacts()).toEqual([artifact("B"), artifact("A")]);

    recentArtifacts(artifact("C"));
    expect(storage.getItem(KEY)).toBeNull();
    expect(recentArtifacts()).toEqual(["C", "B", "A"].map(artifact));

    for (const title of ["D", "E", "F", "B", "F"]) {
      recentArtifacts(artifact(title));
    }
    expect(recentArtifacts()).toEqual(["F", "B", "E", "D", "C"].map(artifact));
    expect(
      Object.keys(storage).filter((key) => key.startsWith(KEY))
    ).toHaveLength(5);
  });

  it("ignores malformed keys when assigning the next visit number", () => {
    const storage = mockStorage();
    recentArtifacts(artifact("A"));
    recentArtifacts(artifact("B"));
    storage.setItem(`${KEY}:broken`, "{");
    recentArtifacts(artifact("A"));
    expect(recentArtifacts()).toEqual([artifact("A"), artifact("B")]);
  });

  it("preserves earlier visits when storage refuses a write", () => {
    const storage = mockStorage();
    recentArtifacts(artifact("A"));
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("Quota exceeded");
    });
    recentArtifacts(artifact("B"));
    expect(recentArtifacts()).toEqual([artifact("A")]);
  });
});
