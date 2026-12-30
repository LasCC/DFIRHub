const TRAILING_SEPARATOR_PATTERN = /[\\/]+$/u;
const TRAILING_WILDCARD_SEGMENT_PATTERN = /(?:\\\*)+$/u;
const DRIVE_LETTER_PATTERN = /^[a-z]:$/iu;
const PATH_SHORTCUTS: [RegExp, string][] = [
  [/^C:\\Users\\%user%\\AppData\\Roaming/iu, "%AppData%"],
  [/^C:\\Users\\%user%\\AppData\\Local(?=\\|$)/iu, "%LocalAppData%"],
  [/^C:\\Users\\%user%/iu, "%UserProfile%"],
  [/^C:\\ProgramData/iu, "%ProgramData%"],
  [/^C:\\Program Files\*/iu, "C:\\Program Files"],
  [/^C:\\Windows/iu, "%SystemRoot%"],
];

export function shortenWindowsPath(path: string): string {
  const trimmed = path
    .replace(TRAILING_SEPARATOR_PATTERN, "")
    .replace(TRAILING_WILDCARD_SEGMENT_PATTERN, "");
  // A drive-relative path (C:) is distinct from the root (C:\).
  if (trimmed !== path && DRIVE_LETTER_PATTERN.test(trimmed)) {
    return trimmed + "\\";
  }
  for (const [pattern, replacement] of PATH_SHORTCUTS) {
    if (pattern.test(trimmed)) {
      return trimmed.replace(pattern, replacement);
    }
  }
  return trimmed;
}

// Search both spellings so a location copied from a row still finds the
// original path. The clipboard and the preview always use the full spelling.
export function matchesWindowsPath(path: string, lowerQuery: string): boolean {
  return (
    path.toLowerCase().includes(lowerQuery) ||
    shortenWindowsPath(path).toLowerCase().includes(lowerQuery)
  );
}

// Keep the canonical URL for saves and for searches that match the whole
// target. A narrower match should open the same files the user just saw.
export function matchLocation(
  name: string,
  query: string,
  location: string,
  otherPaths?: string
) {
  const term = query.trim();
  const needle = term.toLowerCase();
  if (!needle || name.toLowerCase().includes(needle)) {
    return;
  }
  const paths = otherPaths ? [location, ...otherPaths.split("\n")] : [location];
  const matches = paths.filter((path) => matchesWindowsPath(path, needle));
  if (matches.length) {
    return {
      location: matches[0],
      pathFilter: matches.length < paths.length ? term : undefined,
    };
  }
}

export function locationLink(url: string, pathFilter?: string) {
  return pathFilter
    ? `${url}?${new URLSearchParams({ path: pathFilter })}`
    : url;
}
