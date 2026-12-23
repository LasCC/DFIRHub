import { quotePowerShell } from "./commandText";
import type { EntryGroup } from "./kapeEntries";
import { stripTrailingBackslashes, USER_PROFILE_VARIABLE } from "./kapeEntries";
import { isLockedOnLiveSystem } from "./lockedFiles";

interface ScriptTarget extends EntryGroup {
  name: string;
}

interface ScriptOptions {
  source: string;
  destination: string;
}

interface NormalizedEntry {
  name: string;
  safeName: string;
  path: string;
  fileMask?: string;
  recursive: boolean;
}

const NON_ALPHANUMERIC_RUN = /[^a-zA-Z0-9]+/gu;
const LEADING_UNDERSCORE = /^_+|_+$/gu;
const DRIVE_LETTER = /^(?<drive>[A-Za-z]):(?<rest>.*)/u;
const REGEX_MASK_PREFIX = /^regex:\*?/iu;
const MAX_LISTED_LOCKED_ENTRIES = 12;
const REGEX_MASK_MARKER = "regex:";
// Native file copies cannot read NTFS metadata streams. Their targets also
// include the exported filenames for use with previously collected evidence.
const NTFS_STREAM = /^\$\w+:\$\w+$/u;

// A double quote can terminate a cmd.exe path argument. Newlines can start a command.
export function hasInvalidScriptPath({ source, destination }: ScriptOptions) {
  return /["\r\n]/u.test(source + destination);
}

const RESERVED_PROFILE_FOLDERS = [
  "All Users",
  "Default",
  "Default User",
  "Public",
];

function sanitizeFolderName(name: string): string {
  return name
    .replaceAll(NON_ALPHANUMERIC_RUN, "_")
    .replaceAll(LEADING_UNDERSCORE, "");
}

function windowsRoot(value: string) {
  return stripTrailingBackslashes(value.trim().replaceAll("/", "\\"));
}

function destinationRoot(path: string) {
  const root = windowsRoot(path);
  return root.endsWith(":") ? `${root}\\.` : root;
}

function applySourceDrive(pathStr: string, source: string): string {
  return pathStr.replace(DRIVE_LETTER, (_, _drive, rest) => `${source}${rest}`);
}

function normalizeFileMask(fileMask: string | undefined): string | undefined {
  if (!fileMask) {
    return undefined;
  }
  if (REGEX_MASK_PREFIX.test(fileMask)) {
    return `${REGEX_MASK_MARKER}${fileMask.replace(REGEX_MASK_PREFIX, "")}`;
  }
  return fileMask;
}

function isRegexMask(fileMask: string | undefined): fileMask is string {
  return fileMask?.startsWith(REGEX_MASK_MARKER) ?? false;
}

function regexPattern(fileMask: string): string {
  return fileMask.slice(REGEX_MASK_MARKER.length);
}

function prepareEntries(target: ScriptTarget, source: string) {
  const profiles = new Map<string, NormalizedEntry[]>();
  const nonUserEntries: NormalizedEntry[] = [];
  for (const raw of target.entries) {
    if (raw.fileMask && NTFS_STREAM.test(raw.fileMask)) {
      continue;
    }
    const [base, relative] = raw.path.split(USER_PROFILE_VARIABLE);
    const entry = {
      fileMask: normalizeFileMask(raw.fileMask),
      name: raw.name,
      path:
        relative === undefined
          ? applySourceDrive(base, source)
          : stripTrailingBackslashes(relative),
      recursive: raw.recursive === true,
      safeName: sanitizeFolderName(raw.name),
    };
    if (relative === undefined) {
      nonUserEntries.push(entry);
    } else {
      const root = stripTrailingBackslashes(applySourceDrive(base, ""));
      const entries = profiles.get(root) ?? [];
      entries.push(entry);
      profiles.set(root, entries);
    }
  }
  return { profiles, nonUserEntries };
}

function quoteBashSingle(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function lockedEntryWarning(
  target: ScriptTarget,
  commentPrefix: string
): string[] {
  const locked = target.entries.filter(isLockedOnLiveSystem);
  if (locked.length === 0) {
    return [];
  }
  const names = [...new Set(locked.map((entry) => entry.name))];
  const skipped = [
    ...new Set(
      locked
        .map((entry) => entry.fileMask)
        .filter((mask) => mask && NTFS_STREAM.test(mask))
    ),
  ];
  const listed = names.slice(0, MAX_LISTED_LOCKED_ENTRIES);
  const lines = [
    `${commentPrefix} WARNING: ${locked.length} ${locked.length === 1 ? "path is" : "paths are"} locked by Windows on a live system.`,
    `${commentPrefix} Review the following paths separately. This script cannot read raw NTFS metadata.`,
    ...(skipped.length
      ? [
          `${commentPrefix} Skipping NTFS streams ${skipped.join(", ")}. Only previously exported files can be copied.`,
        ]
      : []),
    ...listed.map((name) => `${commentPrefix}   - ${name}`),
  ];
  if (names.length > listed.length) {
    lines.push(
      `${commentPrefix}   ... and ${names.length - listed.length} more`
    );
  }
  lines.push("");
  return lines;
}

function powerShellCollectCall(
  entry: NormalizedEntry,
  sourceExpression: string,
  folderExpression: string
): string {
  const parts = [
    `Collect-Artifact -SourceDir ${sourceExpression}`,
    entry.fileMask ? `-FileMask ${quotePowerShell(entry.fileMask)}` : "",
    `-FolderName ${folderExpression}`,
    entry.recursive ? "-Recurse" : "",
  ];
  return parts.filter(Boolean).join(" ");
}

export function generatePowerShell(
  target: ScriptTarget,
  opts: ScriptOptions
): string {
  if (!target.entries.length || hasInvalidScriptPath(opts)) {
    return "";
  }
  const source = windowsRoot(opts.source);
  const { profiles, nonUserEntries } = prepareEntries(target, source);
  const lines: string[] = [
    "# PowerShell Artifact Collection Script",
    `# Target: ${target.name}`,
    "# Run as Administrator",
    "",
    ...lockedEntryWarning(target, "#"),
    "#Requires -RunAsAdministrator",
    "",
    '$ErrorActionPreference = "Continue"',
    `$SourceRoot = ${quotePowerShell(source)}`,
    `$DestBase   = ${quotePowerShell(destinationRoot(opts.destination))}`,
    "$Summary = @{ Copied = 0; Missed = 0; Errors = 0 }",
    "",
    "function Collect-Artifact {",
    "    param(",
    "        [Parameter(Mandatory)][string]$SourceDir,",
    "        [Parameter(Mandatory)][string]$FolderName,",
    '        [string]$FileMask = "*",',
    "        [switch]$Recurse",
    "    )",
    "    # Expand wildcards in any path segment (e.g. 'Program Files*',",
    "    # 'ScreenConnect Client*'). robocopy itself does not glob the source.",
    "    $SourceDir = $SourceDir.Replace('[', '`[').Replace(']', '`]')",
    "    $sources = @(Get-Item -Path $SourceDir -Force -ErrorAction SilentlyContinue |",
    "        Where-Object { $_.PSIsContainer })",
    "    if ($sources.Count -eq 0) {",
    "        $Summary.Missed++",
    "        return",
    "    }",
    "    foreach ($src in $sources) {",
    "        # Retain the source path so profiles and old installations cannot overwrite one another.",
    "        $relative = $src.FullName.Substring($SourceRoot.Length).TrimStart('\\')",
    "        try {",
    "            $FullDest = Join-Path (Join-Path $DestBase $FolderName) $relative -ErrorAction Stop",
    `            if ($FileMask.StartsWith("${REGEX_MASK_MARKER}")) {`,
    `                $Pattern = '^(?:' + $FileMask.Substring(${REGEX_MASK_MARKER.length}) + ')$'`,
    "                $files = @(Get-ChildItem -LiteralPath $src.FullName -File -Force -Recurse:$Recurse -ErrorAction Stop |",
    "                    Where-Object { $_.Name -match $Pattern })",
    "                if (!$files.Count) { $Summary.Missed++; continue }",
    "                foreach ($file in $files) {",
    "                    $out = Join-Path $FullDest $file.FullName.Substring($src.FullName.Length)",
    "                    $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))",
    "                    Copy-Item -LiteralPath $file.FullName -Destination $out -Force -ErrorAction Stop",
    "                }",
    "                $Summary.Copied++",
    "                continue",
    "            }",
    '            $RoboFlags = @("/COPY:DAT", "/XJ", "/R:0", "/W:0", "/NP", "/NFL", "/NDL", "/NJH", "/NJS")',
    '            if ($Recurse) { $RoboFlags += "/S" }',
    "            # A trailing backslash can escape the closing quote in Windows PowerShell.",
    "            $from = $src.FullName.TrimEnd('\\') + '\\.'",
    "            robocopy $from $FullDest.TrimEnd('\\') $FileMask @RoboFlags /XD $DestBase | Out-Null",
    "            if ($LASTEXITCODE -ge 8) { $Summary.Errors++ }",
    "            elseif ($LASTEXITCODE -band 1) { $Summary.Copied++ }",
    "            else { $Summary.Missed++ }",
    "        } catch { $Summary.Errors++; Write-Warning $_.Exception.Message }",
    "    }",
    "}",
    "",
  ];

  const reservedList = RESERVED_PROFILE_FOLDERS.map((n) => `'${n}'`).join(", ");

  for (const [idx, entry] of nonUserEntries.entries()) {
    lines.push(`# ${idx + 1}. ${entry.name}`);
    const src = stripTrailingBackslashes(entry.path) || entry.path;
    lines.push(
      powerShellCollectCall(
        entry,
        quotePowerShell(src === source ? `${src}\\` : src),
        quotePowerShell(entry.safeName)
      ),
      ""
    );
  }

  for (const [root, userEntries] of profiles) {
    lines.push(
      "# Iterate every user profile under the source drive",
      `Get-ChildItem -LiteralPath "$SourceRoot${root}" -Directory -Force -ErrorAction SilentlyContinue |`,
      `    Where-Object { $_.Name -notin @(${reservedList}) } |`,
      "    ForEach-Object {",
      "        $UserName = $_.Name"
    );
    for (const entry of userEntries) {
      const rel = entry.path;
      const folder = `"${entry.safeName}_$UserName"`;
      lines.push(
        `        # ${entry.name}`,
        rel
          ? `        $UserPath = Join-Path $_.FullName ${quotePowerShell(rel)}`
          : "        $UserPath = $_.FullName",
        `        ${powerShellCollectCall(entry, "$UserPath", folder)}`
      );
    }
    lines.push("    }", "");
  }

  lines.push(
    'Write-Host ("Source folders copied: {0}  Missing or unchanged: {1}  Errors: {2}" -f $Summary.Copied, $Summary.Missed, $Summary.Errors)',
    "if ($Summary.Errors) { exit 1 }"
  );

  return lines.join("\n");
}

// Expand each wildcard directory separately. Robocopy accepts masks for
// filenames only. A path ending in a backslash can escape a closing quote.
function batchLiteral(value: string) {
  return value.replaceAll("%", "%%");
}

function batchEntry(
  entry: NormalizedEntry,
  source: string,
  profileRoot?: string
) {
  const suffix =
    profileRoot === undefined ? entry.path.slice(source.length) : entry.path;
  let relative = profileRoot === undefined ? "" : `${profileRoot}\\%%~nxU`;
  const lines: string[] = [];
  let indent = "";
  for (const part of suffix.split("\\").filter(Boolean)) {
    const segment = batchLiteral(part);
    if (part.includes("*") || part.includes("?")) {
      const variable = String.fromCodePoint(68 + lines.length);
      lines.push(
        `${indent}for /D %%${variable} in ("%SRC%${relative}\\${segment}") do (`
      );
      indent += "    ";
      relative += `\\%%~nx${variable}`;
    } else {
      relative += `\\${segment}`;
    }
  }
  const src = `%SRC%${relative || "\\."}`;
  const user = profileRoot === undefined ? "" : "_%%~nxU";
  const dest = `%DEST%\\${entry.safeName}${user}${relative}`;
  lines.push(`${indent}if exist "${src}\\" (`);
  if (isRegexMask(entry.fileMask)) {
    // Environment variables keep paths and regexes out of PowerShell syntax.
    const recurse = entry.recursive ? " -Recurse" : "";
    lines.push(
      `${indent}    set "FROM=${src}"`,
      `${indent}    set "TO=${dest}"`,
      `${indent}    set "MASK=^(?:${batchLiteral(regexPattern(entry.fileMask))})$"`,
      `${indent}    powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop'; Get-ChildItem -LiteralPath $env:FROM -File -Force${recurse} | Where-Object { $_.Name -match $env:MASK } | ForEach-Object { $out = Join-Path $env:TO $_.FullName.Substring($env:FROM.Length); $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out)); Copy-Item -LiteralPath $_.FullName -Destination $out -Force }"`,
      `${indent}    if errorlevel 1 set "FAILED=1"`
    );
  } else {
    const mask = batchLiteral(entry.fileMask || "*");
    const recurse = entry.recursive ? " /S" : "";
    lines.push(
      `${indent}    robocopy "${src}" "${dest}" "${mask}"${recurse} /COPY:DAT /XJ /R:0 /W:0 /NP /NFL /NDL /NJH /NJS /XD "%DEST%"`,
      `${indent}    if errorlevel 8 set "FAILED=1"`
    );
  }
  lines.push(`${indent})`);
  while (indent) {
    indent = indent.slice(4);
    lines.push(`${indent})`);
  }
  return lines;
}

export function generateBatch(
  target: ScriptTarget,
  opts: ScriptOptions
): string {
  if (!target.entries.length || hasInvalidScriptPath(opts)) {
    return "";
  }
  const source = windowsRoot(opts.source);

  const { profiles, nonUserEntries } = prepareEntries(target, source);
  const lines = [
    "@echo off",
    "setlocal DisableDelayedExpansion",
    "REM Batch Artifact Collection Script",
    `REM Target: ${target.name.replaceAll(/[&|<>^%]/gu, " ")}`,
    "REM Run as Administrator",
    ...lockedEntryWarning(target, "REM").map((line) =>
      line.replaceAll(/[&|<>^%]/gu, " ")
    ),
    `set "SRC=${batchLiteral(source)}"`,
    `set "DEST=${batchLiteral(destinationRoot(opts.destination))}"`,
    'set "FAILED=0"',
    'if not exist "%DEST%" mkdir "%DEST%"',
    'if not exist "%DEST%" exit /b 1',
    "",
  ];
  for (const entry of nonUserEntries) {
    lines.push(...batchEntry(entry, source), "");
  }
  for (const [root, entries] of profiles) {
    lines.push(
      `for /D %%U in ("%SRC%${root}\\*") do (`,
      "    " +
        RESERVED_PROFILE_FOLDERS.map(
          (name) => `if /I not "%%~nxU"=="${name}"`
        ).join(" ") +
        " ("
    );
    for (const entry of entries) {
      lines.push(
        ...batchEntry(entry, source, root).map((line) => "        " + line)
      );
    }
    lines.push("    )", ")", "");
  }
  lines.push(
    'if "%FAILED%"=="1" (echo Some files could not be copied. & exit /b 1)',
    "echo Collection complete.",
    "exit /b 0"
  );
  return lines.join("\r\n");
}

function toWslPath(windowsPath: string): string {
  const match = windowsPath.match(DRIVE_LETTER)?.groups;
  if (match) {
    const drive = match.drive.toLowerCase();
    const rest = match.rest.replaceAll("\\", "/");
    return `/mnt/${drive}${rest}`;
  }
  return windowsPath.replaceAll("\\", "/");
}

function wslCopyCall(
  entry: NormalizedEntry,
  sourceExpression: string,
  destinationExpression: string
): string {
  const mask = quoteBashSingle(entry.fileMask ?? "");
  const recurse = entry.recursive ? "1" : "0";
  return `copy_artifact ${sourceExpression} ${destinationExpression} ${mask} ${recurse}`;
}

export function generateWsl(target: ScriptTarget, opts: ScriptOptions): string {
  if (!target.entries.length || hasInvalidScriptPath(opts)) {
    return "";
  }
  const { profiles, nonUserEntries } = prepareEntries(
    target,
    windowsRoot(opts.source)
  );

  const wslSourceRoot = toWslPath(windowsRoot(opts.source));
  const wslDest = toWslPath(opts.destination.trim());

  const lines: string[] = [
    "#!/bin/bash",
    "# WSL Artifact Collection Script",
    `# Target: ${target.name}`,
    "# Run with sudo for best results",
    "",
    ...lockedEntryWarning(target, "#"),
    "set -uo pipefail",
    "shopt -s nullglob nocaseglob nocasematch",
    "",
    `SRC=${quoteBashSingle(wslSourceRoot)}`,
    `DEST=${quoteBashSingle(wslDest)}`,
    "COPIED=0",
    "MISSED=0",
    "ERRORS=0",
    'mkdir -p -- "$DEST" || exit 1',
    'DEST=$(realpath -- "$DEST") || exit 1',
    "",
    "copy_artifact() {",
    "    local src_pattern=$1",
    "    local dest_name=$2",
    `    local mask=\${3:-}`,
    `    local recurse=\${4:-0}`,
    "    local depth=()",
    '    [ "$recurse" = "1" ] || depth=(-maxdepth 1)',
    "    # Expand wildcards (e.g. 'Program Files*'). compgen -G handles",
    "    # patterns containing spaces without word-splitting issues.",
    "    local matches",
    '    mapfile -t matches < <(compgen -G "$src_pattern" 2>/dev/null)',
    `    if [ "\${#matches[@]}" -eq 0 ]; then`,
    "        MISSED=$((MISSED + 1))",
    "        return",
    "    fi",
    `    local test=(-iname "\${mask:-*}")`,
    '    if [[ "$mask" == regex:* ]]; then',
    `        test=(-iregex ".*/(\${mask#regex:})")`,
    "    fi",
    "    local src out count",
    `    for src in "\${matches[@]}"; do`,
    '        [ -d "$src" ] || continue',
    `        out="$DEST/$dest_name/\${src#"$SRC"/}"`,
    '        if [[ "$src" == "$SRC" ]]; then out="$DEST/$dest_name"; fi',
    '        if ! mkdir -p -- "$out"; then ERRORS=$((ERRORS + 1)); continue; fi',
    `        if count=$(cd "$src" && find . -regextype posix-extended "\${depth[@]}" \\`,
    `            -samefile "$DEST" -prune -o -type f "\${test[@]}" \\`,
    '            -printf x -exec cp -p --parents -t "$out" -- {} + | wc -c); then',
    "            COPIED=$((COPIED + count))",
    "            if (( count == 0 )); then MISSED=$((MISSED + 1)); fi",
    "        else",
    "            ERRORS=$((ERRORS + 1))",
    "        fi",
    "    done",
    "}",
    "",
  ];

  for (const entry of nonUserEntries) {
    const src = toWslPath(stripTrailingBackslashes(entry.path));
    lines.push(
      `# ${entry.name}`,
      wslCopyCall(entry, quoteBashSingle(src), quoteBashSingle(entry.safeName))
    );
  }

  for (const [root, userEntries] of profiles) {
    lines.push(
      "",
      "# Iterate every user profile under the source drive",
      `for user_dir in "$SRC"${root.replaceAll("\\", "/").replaceAll(/[^\w./-]/gu, "\\$&")}/*/; do`,
      '    user_name=$(basename "$user_dir")',
      '    case "$user_name" in',
      `        ${RESERVED_PROFILE_FOLDERS.map((n) => `"${n}"`).join("|")}) continue ;;`,
      "    esac"
    );
    for (const entry of userEntries) {
      const rel = entry.path.replaceAll("\\", "/");
      const srcExpr = rel
        ? `"\${user_dir}"${quoteBashSingle(rel)}`
        : `"$user_dir"`;
      const destName = `"${entry.safeName}_$user_name"`;
      lines.push(
        `    # ${entry.name}`,
        `    ${wslCopyCall(entry, srcExpr, destName)}`
      );
    }
    lines.push("done");
  }

  lines.push(
    "",
    'echo "Files copied: $COPIED  Missing or empty sources: $MISSED  Errors: $ERRORS"',
    "(( ERRORS == 0 ))"
  );

  return lines.join("\n");
}
