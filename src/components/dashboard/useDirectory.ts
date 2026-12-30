import { useEffect, useSyncExternalStore } from "react";

import type { Reference } from "@/lib/dashboard";
import { isSearchHitKind } from "@/lib/references";

let request: Promise<Reference[] | null> | undefined;
let directory: Reference[] | "failed" | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function update(rows: typeof directory) {
  directory = rows;
  for (const listener of listeners) {
    listener();
  }
}

// Share the in-flight request and successful result across the table,
// shortcut editor and subsequent Astro navigations. A failure is retryable.
export function loadDirectory() {
  request ??= fetch("/dashboard-data.json")
    .then(async (response) => {
      if (!response.ok) {
        throw new Error("Dashboard unavailable");
      }
      const rows: Reference[] = await response.json();
      if (
        !Array.isArray(rows) ||
        !rows.length ||
        !rows.every(
          (row) =>
            isSearchHitKind(row.kind) &&
            typeof row.name === "string" &&
            typeof row.category === "string" &&
            typeof row.location === "string" &&
            typeof row.description === "string" &&
            row.url.startsWith("/") &&
            !row.url.startsWith("//")
        )
      ) {
        throw new Error("Invalid dashboard data");
      }
      update(rows);
      return rows;
    })
    .catch(() => {
      request = undefined;
      update("failed");
      return null;
    });
  return request;
}

export function useDirectory(required: boolean) {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => directory,
    () => null
  );
  useEffect(() => {
    if (required && snapshot === null) {
      loadDirectory();
    }
  }, [required, snapshot]);

  return {
    rows: Array.isArray(snapshot) ? snapshot : null,
    pending: required && snapshot === null,
    failed: required && snapshot === "failed",
    handleRetry: () => update(null),
  };
}
