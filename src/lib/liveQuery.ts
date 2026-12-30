import { quoteBashSingle } from "./commandText";

// Only expose explicit, required Bash arguments. Never treat jq variables,
// unquoted expressions or the shell's own defaults as editable text.
const ARGUMENT =
  /"(?<prefix>[\w./-]*)\$\{(?<name>[A-Z][A-Z0-9_]*):\?set \k<name>\}(?<suffix>[\w./-]*)"/gu;

export function liveArguments(code: string) {
  return Array.from(code.matchAll(ARGUMENT), (match) => ({
    name: match[2],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

const NUMERIC = /^\d+$/u;
const CONNECTION = /^postgres(?:ql)?:\/\//iu;

export function argumentError(name: string, value: string) {
  if (!value) {
    return "";
  }
  if (name === "PID" || name === "PGPORT") {
    const limit = name === "PGPORT" ? 65_535 : Number.MAX_SAFE_INTEGER;
    if (!NUMERIC.test(value) || Number(value) < 1 || Number(value) > limit) {
      return name === "PGPORT"
        ? "Enter a port from 1 to 65535."
        : "Enter a positive process ID.";
    }
    return "";
  }
  if (
    name === "PGDATABASE" &&
    (value.includes("=") || CONNECTION.test(value))
  ) {
    return "Enter a database name without connection options.";
  }
  if (name === "PGSOCKET" && !value.startsWith("/")) {
    return "Enter the absolute path to the local socket folder.";
  }
  if (value.startsWith("-") && name !== "FROM") {
    return "Use a value that does not start with a dash.";
  }
  if (value.startsWith("~") && !value.startsWith("~/")) {
    return "Use ~/ or an absolute path.";
  }
  if (name === "ACCESS_LOG" && value.endsWith("*")) {
    return "Enter one log file without a wildcard.";
  }
  return "";
}

const SIMPLE_HOME = /^~\/[\w./-]*$/u;

export function fillArgument(original: string, value: string) {
  if (!value) {
    return original;
  }
  return original.replaceAll(
    ARGUMENT,
    (_, prefix: string, _name: string, suffix: string) => {
      const text =
        prefix + (suffix ? value.replace(/\/+$/u, "") : value) + suffix;
      // Leave only the leading ~/ unquoted when the path needs escaping.
      if (SIMPLE_HOME.test(text)) {
        return text;
      }
      return text.startsWith("~/")
        ? "~/" + quoteBashSingle(text.slice(2))
        : quoteBashSingle(text);
    }
  );
}
