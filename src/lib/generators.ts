import { quotePowerShell } from "./commandText";
import type { EntryGroup } from "./kapeEntries";
import { stripTrailingBackslashes, USER_PROFILE_VARIABLE } from "./kapeEntries";
import { isLockedOnLiveSystem } from "./lockedFiles";

export interface ScriptTarget extends EntryGroup {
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
  const listed = names.slice(0, MAX_LISTED_LOCKED_ENTRIES);
  const lines = [
    `${commentPrefix} WARNING: ${locked.length} ${locked.length === 1 ? "path is" : "paths are"} locked by Windows on a live system.`,
    `${commentPrefix} Review the following paths separately. This script cannot read raw NTFS metadata.`,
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
  if (target.entries.length === 0) {
    return "";
  }
  const { profiles, nonUserEntries } = prepareEntries(target, opts.source);
  const lines: string[] = [
    "# PowerShell Artifact Collection Script",
    `# Target: ${target.name}`,
    "# Run as Administrator",
    "",
    ...lockedEntryWarning(target, "#"),
    "#Requires -RunAsAdministrator",
    "",
    '$ErrorActionPreference = "Continue"',
    `$SourceRoot = "${opts.source}"`,
    `$DestBase   = "${opts.destination}"`,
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
    "    $sources = @(Get-Item -Path $SourceDir -Force -ErrorAction SilentlyContinue |",
    "        Where-Object { $_.PSIsContainer })",
    "    if ($sources.Count -eq 0) {",
    "        $Summary.Missed++",
    "        return",
    "    }",
    "    $FullDest = Join-Path -Path $DestBase -ChildPath $FolderName",
    "    $null = New-Item -ItemType Directory -Force -Path $FullDest -ErrorAction SilentlyContinue",
    "    foreach ($src in $sources) {",
    `        if ($FileMask.StartsWith("${REGEX_MASK_MARKER}")) {`,
    `            $Pattern = $FileMask.Substring(${REGEX_MASK_MARKER.length})`,
    "            Get-ChildItem -LiteralPath $src.FullName -File -Force -Recurse:$Recurse -ErrorAction SilentlyContinue |",
    "                Where-Object { $_.Name -match $Pattern } |",
    "                Copy-Item -Destination $FullDest -Force -ErrorAction SilentlyContinue",
    "            $Summary.Copied++",
    "            continue",
    "        }",
    '        $RoboFlags = @("/COPY:DAT", "/R:0", "/W:0", "/NP", "/NFL", "/NDL", "/NJH", "/NJS")',
    '        if ($Recurse) { $RoboFlags += "/E" }',
    '        robocopy $src.FullName "$FullDest" "$FileMask" @RoboFlags 2>$null | Out-Null',
    "        if ($LASTEXITCODE -le 7) { $Summary.Copied++ } else { $Summary.Errors++ }",
    "    }",
    "}",
    "",
  ];

  const reservedList = RESERVED_PROFILE_FOLDERS.map((n) => `'${n}'`).join(", ");

  for (const [idx, entry] of nonUserEntries.entries()) {
    lines.push(`# ${idx + 1}. ${entry.name}`);
    const src = stripTrailingBackslashes(entry.path);
    lines.push(
      powerShellCollectCall(
        entry,
        quotePowerShell(src),
        quotePowerShell(entry.safeName)
      ),
      ""
    );
  }

  for (const [root, userEntries] of profiles) {
    lines.push(
      "# Iterate every user profile under the source drive",
      `Get-ChildItem "$SourceRoot${root}" -Directory -Force -ErrorAction SilentlyContinue |`,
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
    'Write-Host ("Collection complete. Copied: {0}  Missed: {1}  Errors: {2}" -f $Summary.Copied, $Summary.Missed, $Summary.Errors) -ForegroundColor Green'
  );

  return lines.join("\n");
}

const BATCH_ROBOCOPY_FLAGS = "/COPY:DAT /R:0 /W:0 /NP /NFL /NDL /NJH /NJS";

function batchRobocopyFlags(entry: NormalizedEntry): string {
  return entry.recursive ? `/E ${BATCH_ROBOCOPY_FLAGS}` : BATCH_ROBOCOPY_FLAGS;
}

function batchRegexCopy(
  entry: NormalizedEntry,
  sourceExpression: string,
  destinationExpression: string
): string {
  const pattern = quotePowerShell(regexPattern(entry.fileMask ?? ""));
  const recurse = entry.recursive ? " -Recurse" : "";
  return `powershell -NoProfile -Command "New-Item -ItemType Directory -Force -Path '${destinationExpression}' | Out-Null; Get-ChildItem -Path '${sourceExpression}' -File -Force${recurse} -ErrorAction SilentlyContinue | Where-Object { $_.Name -match ${pattern} } | Copy-Item -Destination '${destinationExpression}' -Force"`;
}

function batchCopy(
  entry: NormalizedEntry,
  sourceExpression: string,
  destinationExpression: string
): string {
  if (isRegexMask(entry.fileMask)) {
    return batchRegexCopy(entry, sourceExpression, destinationExpression);
  }
  const mask = entry.fileMask ? ` "${entry.fileMask}"` : "";
  return `robocopy "${sourceExpression}\\" "${destinationExpression}"${mask} ${batchRobocopyFlags(entry)} >nul 2>&1`;
}

export function generateBatch(
  target: ScriptTarget,
  opts: ScriptOptions
): string {
  if (target.entries.length === 0) {
    return "";
  }
  const { profiles, nonUserEntries } = prepareEntries(target, opts.source);

  const lines: string[] = [
    "@echo off",
    "setlocal EnableDelayedExpansion",
    "",
    "REM Batch Artifact Collection Script",
    `REM Target: ${target.name}`,
    "REM Run as Administrator",
    "",
    ...lockedEntryWarning(target, "REM"),
    `set "SRC=${opts.source}"`,
    `set "DEST=${opts.destination}"`,
    `if not exist "%DEST%" mkdir "%DEST%"`,
    "",
  ];

  for (const entry of nonUserEntries) {
    const src = stripTrailingBackslashes(entry.path);
    const destination = `%DEST%\\${entry.safeName}`;
    lines.push(`REM ${entry.name}`);
    if (isRegexMask(entry.fileMask)) {
      lines.push(batchCopy(entry, src, destination));
    } else if (src.includes("*") || src.includes("?")) {
      // robocopy and `if exist` don't expand wildcards in mid-path segments
      // (e.g. "Program Files*"). Shell out to PowerShell to enumerate the
      // matching directories first, then robocopy each result.
      const psLiteral = quotePowerShell(src);
      lines.push(
        `for /F "usebackq delims=" %%D in (\`powershell -NoProfile -Command "Get-Item -Path ${psLiteral} -Force -ErrorAction SilentlyContinue | Where-Object PSIsContainer | ForEach-Object FullName"\`) do (`,
        `    ${batchCopy(entry, "%%D", destination)}`,
        ")"
      );
    } else {
      lines.push(
        `if exist "${src}\\" (`,
        `    ${batchCopy(entry, src, destination)}`,
        ")"
      );
    }
    lines.push("");
  }

  for (const [root, userEntries] of profiles) {
    lines.push(
      "REM Iterate every user profile under the source drive",
      `for /D %%U in ("%SRC%${root}\\*") do (`,
      `    set "SKIP=0"`
    );
    for (const reserved of RESERVED_PROFILE_FOLDERS) {
      lines.push(`    if /I "%%~nxU"=="${reserved}" set "SKIP=1"`);
    }
    lines.push(`    if "!SKIP!"=="0" (`);
    for (const entry of userEntries) {
      const rel = entry.path;
      const relSuffix = rel ? `\\${rel}` : "";
      const srcExpr = `%%U${relSuffix}`;
      const destination = `%DEST%\\${entry.safeName}_%%~nxU`;
      lines.push(
        `        REM ${entry.name}`,
        `        if exist "${srcExpr}\\" (`,
        `            ${batchCopy(entry, srcExpr, destination)}`,
        `        )`
      );
    }
    lines.push(`    )`, `)`, "");
  }

  lines.push("echo Collection complete!", "endlocal", "pause");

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
  if (target.entries.length === 0) {
    return "";
  }
  const { profiles, nonUserEntries } = prepareEntries(target, opts.source);

  const wslSourceRoot = toWslPath(opts.source);
  const wslDest = toWslPath(opts.destination);

  const lines: string[] = [
    "#!/bin/bash",
    "# WSL Artifact Collection Script",
    `# Target: ${target.name}`,
    "# Run with sudo for best results",
    "",
    ...lockedEntryWarning(target, "#"),
    "set -u",
    "",
    `SRC="${wslSourceRoot}"`,
    `DEST="${wslDest}"`,
    "COPIED=0",
    "MISSED=0",
    'mkdir -p "$DEST"',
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
    '    mkdir -p "$DEST/$dest_name"',
    `    for src in "\${matches[@]}"; do`,
    '        [ -d "$src" ] || continue',
    `        if [[ "$mask" == ${REGEX_MASK_MARKER}* ]]; then`,
    `            (cd "$src" && find . \${depth[@]+"\${depth[@]}"} -type f -regextype posix-extended -regex ".*/\${mask#${REGEX_MASK_MARKER}}" -exec cp -p --parents {} "$DEST/$dest_name/" \\;) 2>/dev/null`,
    "        else",
    `            (cd "$src" && find . \${depth[@]+"\${depth[@]}"} -type f -name "\${mask:-*}" -exec cp -p --parents {} "$DEST/$dest_name/" \\;) 2>/dev/null`,
    "        fi",
    "    done",
    "    COPIED=$((COPIED + 1))",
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
    'echo -e "\\033[32mCollection complete. Copied: $COPIED  Missed: $MISSED\\033[0m"'
  );

  return lines.join("\n");
}
