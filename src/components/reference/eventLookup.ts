const PAGE_SIZE = 50;

export function parseEventLookup(text: string, total: number) {
  const [header, ...lines] = text.split("\n");
  if (lines.at(-1) === "") {
    lines.pop();
  }
  if (header !== "Code\tMeaning" || lines.length !== total) {
    throw new Error("Incomplete event lookup");
  }
  return lines.map((line) => {
    const [code, meaning] = line.split("\t");
    if (!code || meaning === undefined) {
      throw new Error("Invalid event lookup entry");
    }
    return { code, meaning, text: `${code} ${meaning}`.toLowerCase() };
  });
}

export function bindEventLookup(
  details: HTMLDetailsElement,
  link: HTMLAnchorElement,
  refresh: () => void
) {
  const count = details.querySelector("[data-value-count]");
  const list = details.querySelector("dl");
  const more = details.querySelector("button");
  const status = details.querySelector('[role="status"]');
  if (!(count && list && more && status)) {
    return () => false;
  }
  const total = Number(count.textContent);
  let entries: ReturnType<typeof parseEventLookup> | undefined;
  let results: ReturnType<typeof parseEventLookup> = [];
  let state: "loading" | "unavailable" | undefined;
  let open = details.open;
  let term = "";

  const showMore = () => {
    const start = list.childElementCount;
    for (const { code, meaning } of results.slice(start, start + PAGE_SIZE)) {
      const row = document.createElement("div");
      const key = document.createElement("dt");
      const value = document.createElement("dd");
      key.textContent = code;
      value.textContent = meaning;
      row.append(key, value);
      list.append(row);
    }
    list.hidden = false;
    more.hidden = list.childElementCount >= results.length;
    status.textContent = `Showing ${list.childElementCount} of ${results.length}`;
  };

  const load = async () => {
    state = "loading";
    status.textContent = "Loading values…";
    try {
      const response = await fetch(link.href);
      if (!response.ok) {
        throw new Error("Could not load event lookup");
      }
      entries = parseEventLookup(await response.text(), total);
      results = entries;
      state = undefined;
      status.textContent = "";
    } catch {
      state = "unavailable";
      status.textContent = "Could not load values. Try the plain text link.";
    }
    // The filter may have changed or been cleared during the request.
    if (term) {
      refresh();
    } else if (entries && details.open) {
      showMore();
    }
  };

  more.addEventListener("click", showMore);
  details.addEventListener("toggle", () => {
    if (!details.open) {
      return;
    }
    if (!entries && state !== "loading") {
      void load();
    } else if (entries && !list.childElementCount) {
      showMore();
    }
  });

  return (query: string, active: boolean) => {
    if (!active) {
      open = details.open;
    }
    term = query;
    if (!entries) {
      if (!term && state === "unavailable") {
        state = undefined;
      }
      if (term && !state) {
        void load();
      }
      return term ? state : false;
    }
    const hits = term
      ? entries.filter((entry) => entry.text.includes(term))
      : [];
    const matched = hits.length > 0;
    results = matched ? hits : entries;
    count.textContent =
      results.length < total ? `${results.length} of ${total}` : String(total);
    details.open = open || matched;
    list.replaceChildren();
    if (details.open) {
      showMore();
    }
    return matched;
  };
}
