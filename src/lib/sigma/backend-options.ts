export type BackendOption = [key: string, value: string];

export function readBackendOptions(stored: unknown): BackendOption[] {
  if (!stored || typeof stored !== "object") {
    return [];
  }
  // Older settings stored options as a single object.
  const rows = Array.isArray(stored) ? stored : Object.entries(stored);
  return rows.filter(
    (row): row is BackendOption =>
      Array.isArray(row) &&
      row.length === 2 &&
      typeof row[0] === "string" &&
      typeof row[1] === "string"
  );
}

export function parseBackendOptions(rows: BackendOption[]) {
  const options = new Map<string, string>();
  for (const [rawKey, value] of rows) {
    const key = rawKey.trim();
    if (!key && !value) {
      continue;
    }
    if (!key) {
      return { error: "Enter a key for each backend option." };
    }
    if (options.has(key)) {
      return { error: `The backend option “${key}” has more than one entry.` };
    }
    options.set(key, value);
  }
  return { options: options.size ? Object.fromEntries(options) : undefined };
}
