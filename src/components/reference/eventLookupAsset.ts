import { createHash } from "node:crypto";

// Keep short dictionaries in the article. The large ones can contain
// thousands of entries and are often shared across several events.
const MIN_SHARED_VALUES = 50;
const SEPARATORS = /[\t\r\n]+/gu;

export function eventLookupAsset(values: [string, string][]) {
  if (values.length < MIN_SHARED_VALUES) {
    return;
  }

  const rows = values.map(
    ([code, meaning]) =>
      `${code.replaceAll(SEPARATORS, " ")}\t${meaning.replaceAll(SEPARATORS, " ")}`
  );
  const text = `Code\tMeaning\n${rows.join("\n")}\n`;
  const id = createHash("sha256").update(text).digest("hex").slice(0, 16);
  return { id, text };
}
