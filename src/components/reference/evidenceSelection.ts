// Registry values can share a key. Other lists keep one line per row,
// including paths that appear under more than one collection member.
export function evidenceSelection(noun: string, values: readonly string[]) {
  const copies = noun === "key paths" ? [...new Set(values)] : values;
  return { text: copies.join("\n"), count: copies.length };
}

interface FilteredEvidence {
  matches: readonly { value: string | undefined }[];
  active: boolean;
  incomplete?: boolean;
}

export function bindEvidenceSelection(
  panel: Element,
  noun: string,
  total: number
) {
  const status = panel.querySelector(".trace-count");
  const copy = panel.querySelector<HTMLButtonElement>('[data-copy-kind="all"]');
  const count = copy?.querySelector("[data-copy-count]");
  if (!(status && copy && count)) {
    return;
  }
  const originalLabel = copy.dataset.copyLabel ?? noun;

  return ({ matches, active, incomplete = false }: FilteredEvidence) => {
    const values = matches.flatMap(({ value }) => value ?? []);
    const selection = evidenceSelection(noun, values);
    const label = active ? `Matching ${noun}` : originalLabel;

    // The heading counts matching rows. The button counts clipboard lines.
    status.textContent = active
      ? `${matches.length} / ${total}`
      : String(total);
    count.textContent = active ? String(selection.count) : "all";
    delete copy.dataset.copied;
    copy.dataset.copy = selection.text;
    copy.dataset.copyLabel = label;
    copy.ariaLabel = `Copy ${label.toLowerCase()} to clipboard`;
    copy.disabled = incomplete || !selection.count;
  };
}
