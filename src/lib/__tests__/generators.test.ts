import { execFileSync } from "node:child_process";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CommandGenerator } from "../../components/artifact/CommandGenerator";
import { generateBatch, generatePowerShell, generateWsl } from "../generators";
import { toScriptEntry } from "../kapeEntries";
import {
  getResolvedEntries,
  getTargetBySlug,
  resolveCompoundReferences,
  targetSourcePath,
} from "../kapefiles";
import type { KapeTarget } from "../kapefiles";

const anyDesk: KapeTarget = {
  author: "Andrew Rathbun, Scott Hanson, and Nicole Jao",
  category: "Apps",
  description: "AnyDesk",
  documentation: [],
  isCompound: false,
  kapeName: "AnyDesk",
  name: "AnyDesk",
  referencedTargets: [],
  slug: "anydesk",
  sourceFile: "AnyDesk.tkape",
  entries: [
    {
      category: "Communications",
      fileMask: "*.trace",
      name: "AnyDesk Logs - User Profile - *.trace",
      path: "C:\\Users\\%user%\\AppData\\Roaming\\AnyDesk\\",
    },
    {
      category: "Communications",
      fileMask: "*.trace",
      name: "AnyDesk Logs - ProgramData - *.trace",
      path: "C:\\ProgramData\\AnyDesk\\",
    },
    {
      category: "Communications",
      fileMask: "*.anydesk",
      name: "AnyDesk Videos",
      path: "C:\\Users\\%user%\\Videos\\AnyDesk\\",
    },
    {
      category: "Communications",
      name: "AnyDesk Logs - System User Account",
      path: "C:\\Windows\\SysWOW64\\config\\systemprofile\\AppData\\Roaming\\AnyDesk\\",
    },
    {
      category: "Communications",
      fileMask: "*.txt",
      name: "AnyDesk Chat Logs - User Profile",
      path: "C:\\Users\\%user%\\AppData\\Roaming\\AnyDesk\\chat",
    },
    {
      category: "Communications",
      fileMask: "file_transfer_trace.txt",
      name: "AnyDesk File Transfer Logs - Running in portable mode",
      path: "C:\\Users\\%user%\\AppData\\Roaming\\AnyDesk",
    },
  ],
  version: "1.5",
};

const compound: KapeTarget = {
  ...anyDesk,
  isCompound: true,
  name: "PackageManagers",
  referencedTargets: ["Chocolatey.tkape"],
  kapeName: "PackageManagers",
  slug: "packagemanagers",
  entries: [],
};

const defaultOpts = { destination: "D:\\Evidence", source: "C:" };

function renderGenerator(entries: KapeTarget["entries"]) {
  const target = { name: "Example", entries: entries.map(toScriptEntry) };
  return renderToStaticMarkup(createElement(CommandGenerator, { target }));
}

describe("collection script panel", () => {
  it("defaults to PowerShell with Batch and WSL alternatives", () => {
    const markup = renderGenerator(anyDesk.entries);
    expect(markup).toContain("PowerShell Artifact Collection Script");
    expect(markup).toContain('id="format-batch"');
    expect(markup).toContain('id="format-wsl"');
    expect(markup).not.toContain("KAPE");
  });

  it("prerenders controls without duplicating large scripts in HTML", () => {
    const markup = renderGenerator(
      Array.from({ length: 100 }, () => anyDesk.entries[0])
    );
    expect(markup).toContain('id="commands-heading"');
    expect(markup).toContain('id="source-input"');
    expect(markup).toContain('id="dest-input"');
    expect(markup).not.toContain("PowerShell Artifact Collection Script");
  });

  it("keeps script-like names in the serialized target as plain data", () => {
    const name = "A </script><b>name</b> & more";
    const markup = renderGenerator([{ ...anyDesk.entries[0], name }]);
    const json = markup.match(
      /<script [^>]*data-command-target[^>]*>(?<data>.*?)<\/script>/su
    )?.groups?.data;
    expect(markup).not.toContain("</script><b>");
    expect(JSON.parse(json ?? "null").entries[0][0]).toBe(name);
  });

  it("renders no copy action for an unresolved collection", () => {
    expect(renderGenerator([])).toBe("");
  });
});

describe("unresolved collections", () => {
  it.each([generatePowerShell, generateBatch, generateWsl])(
    "%s produces no script when the target has no paths",
    (generate) => {
      expect(generate(compound, defaultOpts)).toBe("");
    }
  );
});

describe("generatePowerShell — AnyDesk", () => {
  const script = generatePowerShell(anyDesk, defaultOpts);

  it("does NOT fall back to $env:USERPROFILE (the original bug)", () => {
    expect(script).not.toContain("$env:USERPROFILE");
    expect(script).not.toContain("$env:USERNAME");
  });

  it("iterates every user profile under $SourceRoot\\Users", () => {
    expect(script).toContain(
      'Get-ChildItem -LiteralPath "$SourceRoot\\Users" -Directory'
    );
    expect(script).toMatch(/ForEach-Object \{/u);
  });

  it("honors a custom source drive for BOTH user and system paths", () => {
    const mounted = generatePowerShell(anyDesk, {
      destination: "D:\\Evidence",
      source: "E:",
    });
    expect(mounted).toContain("$SourceRoot = 'E:'");
    expect(mounted).toContain("'E:\\ProgramData\\AnyDesk'");
    expect(mounted).not.toContain("C:\\ProgramData\\AnyDesk");
    expect(mounted).not.toContain("C:\\Users");
  });

  it("skips reserved profile folders", () => {
    expect(script).toContain("'All Users'");
    expect(script).toContain("'Default'");
    expect(script).toContain("'Default User'");
    expect(script).toContain("'Public'");
  });

  it("suffixes per-user folder names with the username to avoid collisions", () => {
    expect(script).toContain("$UserName");
    expect(script).toMatch(/AnyDesk_Logs_User_Profile_trace_\$UserName/u);
  });

  it("collapses underscore runs in folder names", () => {
    expect(script).not.toContain("___");
    expect(script).not.toMatch(/_ _/u);
  });

  it("preserves Path vs. FileMask relationship for trailing-slash-less paths", () => {
    expect(script).toMatch(
      /AnyDesk\\chat'\s+Collect-Artifact .* -FileMask '\*\.txt'/u
    );
    expect(script).toMatch(
      /Roaming\\AnyDesk'\s+Collect-Artifact .* -FileMask 'file_transfer_trace\.txt'/u
    );
  });

  it("flattens a compound target into copy commands for resolved paths", () => {
    const flat = { ...compound, entries: getResolvedEntries(compound) };
    const out = generatePowerShell(flat, defaultOpts);
    expect(out).toContain("Collect-Artifact");
    // PackageManagers references Chocolatey.tkape, whose Path lives under
    // C:\ProgramData\chocolatey — confirms transitive resolution worked.
    expect(out).toContain("chocolatey");
  });
});

// Mirrors the real ScreenConnect.tkape — exercises wildcard expansion in
// mid-path segments ("Program Files*") and at the leaf ("ScreenConnect Client*").
const wildcardTarget: KapeTarget = {
  ...anyDesk,
  isCompound: false,
  name: "ScreenConnect",
  referencedTargets: [],
  slug: "screenconnect",
  kapeName: "ScreenConnect",
  sourceFile: "ScreenConnect.tkape",
  entries: [
    {
      category: "ApplicationLogs",
      fileMask: "Session.db",
      name: "ScreenConnect Session Database",
      path: "C:\\Program Files*\\ScreenConnect\\App_Data\\",
    },
    {
      category: "ApplicationLogs",
      fileMask: "user.config",
      name: "ScreenConnect User Config",
      path: "C:\\ProgramData\\ScreenConnect Client*\\",
    },
  ],
};

describe("generated collection paths", () => {
  const sources = {
    source: "E:\\Image O'Brien!\\",
    destination: "F:\\Case 22\\ ",
  };
  const brave = {
    ...anyDesk,
    entries: [
      {
        name: "Cache",
        category: "Browsers",
        path: "C:\\Users\\%users%\\AppData\\Brave",
        fileMask: "*",
      },
    ],
  };
  it("recognizes the plural profile token and quotes source folders", () => {
    const ps = generatePowerShell(brave, sources);
    expect(ps).toContain("$SourceRoot = 'E:\\Image O''Brien!'");
    expect(ps).toContain("Join-Path $_.FullName 'AppData\\Brave'");
    expect(ps).toContain("$src.FullName.Substring($SourceRoot.Length)");
    expect(generateBatch(brave, sources)).toContain(
      '"%SRC%\\Users\\%%~nxU\\AppData\\Brave"'
    );
    expect(generateWsl(brave, sources)).toContain(
      `"\${user_dir}"'AppData/Brave'`
    );
  });
  it("does not render a command with a broken path argument", () => {
    for (const generate of [generateBatch, generatePowerShell, generateWsl]) {
      expect(generate(anyDesk, { ...sources, destination: 'F:\\Case"' })).toBe(
        ""
      );
      expect(
        generate(anyDesk, { ...sources, source: "C:\\folder\nsecond" })
      ).toBe("");
    }
  });
});

describe("wildcard expansion in path segments", () => {
  it("PowerShell uses Get-Item to glob and iterates matching directories", () => {
    const out = generatePowerShell(wildcardTarget, defaultOpts);
    // robocopy itself can't expand wildcards, so the script must enumerate
    // matches first via Get-Item and loop with foreach.
    expect(out).toContain("Get-Item -Path $SourceDir");
    expect(out).toContain("foreach ($src in $sources)");
    expect(out).toContain("$from = $src.FullName.TrimEnd('\\') + '\\.'");
    expect(out).toContain("robocopy $from $FullDest.TrimEnd('\\')");
    expect(out).not.toContain("Test-Path -LiteralPath");
  });

  it("Batch expands wildcard segments in both paths and keeps quotes balanced", () => {
    const out = generateBatch(wildcardTarget, defaultOpts);
    expect(out).toContain('for /D %%D in ("%SRC%\\Program Files*")');
    expect(out).toContain('robocopy "%SRC%\\%%~nxD\\ScreenConnect\\App_Data"');
    expect(out).toContain(
      '"%DEST%\\ScreenConnect_User_Config\\ProgramData\\%%~nxD"'
    );
    expect(out).not.toMatch(/robocopy "[^"]+\\"/u);
  });

  it("Batch keeps simple if-exist + robocopy for non-wildcarded paths", () => {
    const out = generateBatch(anyDesk, defaultOpts);
    expect(out).not.toContain("powershell -NoProfile");
    expect(out).toContain('if exist "%SRC%\\ProgramData\\AnyDesk\\"');
  });

  it("WSL uses compgen -G to expand wildcards safely", () => {
    const out = generateWsl(wildcardTarget, defaultOpts);
    expect(out).toContain('compgen -G "$src_pattern"');
    expect(out).toContain("mapfile -t matches");
    expect(out).toContain(`for src in "\${matches[@]}"`);
    expect(out).not.toContain('find "$src_dir"');
  });
});

describe("generateBatch — AnyDesk", () => {
  const script = generateBatch(anyDesk, defaultOpts);

  it("preserves exclamation marks and skips reserved profiles without delayed expansion", () => {
    expect(script).toContain("setlocal DisableDelayedExpansion");
    expect(script).toContain('if /I not "%%~nxU"=="All Users"');
    expect(script).toContain('if errorlevel 8 set "FAILED=1"');
  });

  it("iterates under %SRC%\\Users\\* rather than %USERNAME%", () => {
    expect(script).toContain(`for /D %%U in ("%SRC%\\Users\\*")`);
    expect(script).not.toContain("%USERNAME%");
  });

  it("does not use goto labels inside parenthesized for blocks", () => {
    // goto inside a for (...) body is a common batch footgun
    expect(script).not.toMatch(/\(\s*[\s\S]*?goto :/u);
  });

  it("honors a custom source drive", () => {
    const mounted = generateBatch(anyDesk, {
      destination: "D:\\Evidence",
      source: "E:",
    });
    expect(mounted).toContain(`set "SRC=E:"`);
    expect(mounted).toContain(`"%SRC%\\ProgramData\\AnyDesk"`);
    expect(mounted).not.toContain("C:\\Users");
  });

  it("uses CRLF line endings for Windows compatibility", () => {
    expect(script.includes("\r\n")).toBe(true);
  });
});

describe("generateWsl — AnyDesk", () => {
  const script = generateWsl(anyDesk, defaultOpts);

  it("iterates under $SRC/Users/*/ rather than detecting one user", () => {
    expect(script).toContain('for user_dir in "$SRC"/Users/*/');
    expect(script).not.toContain("cmd.exe");
  });

  it("skips reserved folders with a case statement", () => {
    expect(script).toContain('"All Users"|"Default"|"Default User"|"Public"');
  });

  it("mounts the custom source drive under /mnt/<drive>", () => {
    const mounted = generateWsl(anyDesk, {
      destination: "/mnt/d/Evidence",
      source: "E:",
    });
    expect(mounted).toContain("SRC='/mnt/e'");
  });
});

it.each([
  anyDesk,
  wildcardTarget,
  { ...compound, entries: getResolvedEntries(compound) },
])("generates a nonempty, parseable Bash script for $name", (target) => {
  const script = generateWsl(target, defaultOpts);
  expect(script).toMatch(/^\s*copy_artifact /mu);
  execFileSync("bash", ["-n"], { input: script });
});

const mixedTarget: KapeTarget = {
  ...anyDesk,
  name: "Mixed",
  slug: "mixed",
  kapeName: "!Mixed",
  sourceFile: "!Mixed.tkape",
  entries: [
    {
      category: "FileSystem",
      fileMask: "$MFT",
      name: "$MFT",
      path: "C:\\",
    },
    {
      category: "Executables",
      fileMask: "*.pf",
      name: "Prefetch",
      path: "C:\\Windows\\prefetch\\",
    },
    {
      category: "Logs",
      fileMask: "*.log",
      name: "Recursive logs",
      path: "C:\\ProgramData\\Vendor\\",
      recursive: true,
    },
    {
      category: "SQLiteDatabases",
      fileMask: "regex:*.+\\.(db|db-wal)",
      name: "SQLite",
      path: "C:\\Users\\%user%\\AppData\\Local\\App\\",
      recursive: true,
    },
  ],
};

describe("Recursive and regex file masks", () => {
  it("PowerShell recurses only for entries marked Recursive", () => {
    const out = generatePowerShell(mixedTarget, defaultOpts);
    expect(out).toContain(
      "Collect-Artifact -SourceDir 'C:\\Windows\\prefetch' -FileMask '*.pf' -FolderName 'Prefetch'\n"
    );
    expect(out).toContain("-FolderName 'Recursive_logs' -Recurse");
    expect(out).toContain('if ($Recurse) { $RoboFlags += "/S" }');
  });

  it("strips the KAPE regex prefix into a pattern every script can use", () => {
    const out = generatePowerShell(mixedTarget, defaultOpts);
    expect(out).toContain("-FileMask 'regex:.+\\.(db|db-wal)'");
    expect(out).toContain("Where-Object { $_.Name -match $Pattern }");
  });

  it("Batch adds /S only for recursive entries and filters regex masks with PowerShell", () => {
    const out = generateBatch(mixedTarget, defaultOpts);
    expect(out).toMatch(
      /robocopy "%SRC%\\Windows\\prefetch" "%DEST%\\Prefetch\\Windows\\prefetch" "\*\.pf" \/COPY:DAT/u
    );
    expect(out).toMatch(/"\*\.log" \/S \/COPY:DAT/u);
    expect(out).toContain('set "MASK=^(?:.+\\.(db|db-wal))$"');
    expect(out).toContain("-match $env:MASK");
  });

  it("WSL passes the recursion flag and handles regex masks with find -regex", () => {
    const out = generateWsl(mixedTarget, defaultOpts);
    expect(out).toContain(
      "copy_artifact '/mnt/c/Windows/prefetch' 'Prefetch' '*.pf' 0"
    );
    expect(out).toContain("'Recursive_logs' '*.log' 1");
    expect(out).toContain("-regextype posix-extended");
    expect(out).toContain("-iregex");
    expect(out).toContain("-iname");
    expect(out).toContain(`out="$DEST/$dest_name/\${src#"$SRC"/}"`);
  });
});

describe("dollar signs in KAPE paths", () => {
  it("keeps $MFT and $Recycle.Bin literal instead of expanding them as variables", () => {
    const target = {
      ...mixedTarget,
      entries: [
        ...mixedTarget.entries,
        {
          category: "FileSystem",
          name: "Recycle bin",
          path: "C:\\$Recycle.Bin",
        },
      ],
    };
    const ps = generatePowerShell(target, defaultOpts);
    const wsl = generateWsl(target, defaultOpts);
    expect(ps).toContain("'C:\\$Recycle.Bin'");
    expect(wsl).toContain("'/mnt/c/$Recycle.Bin'");
    expect(ps).toContain("-FileMask '$MFT'");
    expect(ps).not.toContain('"$MFT"');
    expect(wsl).toContain("'$MFT'");
    expect(wsl).not.toContain('"$MFT"');
  });
});

it("resolves the WSL collection and preserves nested source links", () => {
  const wsl = getTargetBySlug("wsl");
  const ubuntu = getTargetBySlug("ubuntu");
  if (!wsl || !ubuntu) {
    throw new Error("Missing WSL targets");
  }
  expect(resolveCompoundReferences(wsl)).toContain(ubuntu);
  expect(targetSourcePath(ubuntu)).toBe("Targets/Windows/WSL/Ubuntu.tkape");
  expect(getResolvedEntries(wsl)).toContainEqual(
    expect.objectContaining({ fileMask: "os-release" })
  );
});

it("warns about NTFS streams and copies the corresponding exported file", () => {
  const target = getTargetBySlug("sds");
  if (!target) {
    throw new Error("Missing SDS target");
  }
  for (const generate of [generateBatch, generatePowerShell, generateWsl]) {
    const script = generate(target, defaultOpts);
    expect(script).toContain("Skipping NTFS streams $Secure:$SDS");
    expect(script).toContain("$Secure_$SDS");
    expect(script.split("$Secure:$SDS")).toHaveLength(2);
  }
});

describe("locked file warning", () => {
  it("lists paths a live copy cannot read in every script", () => {
    for (const out of [
      generatePowerShell(mixedTarget, defaultOpts),
      generateBatch(mixedTarget, defaultOpts),
      generateWsl(mixedTarget, defaultOpts),
    ]) {
      expect(out).toContain("WARNING: 1 path is locked by Windows");
      expect(out).toContain("- $MFT");
      expect(out).not.toContain("KAPE");
    }
  });

  it("stays silent when nothing is locked", () => {
    expect(generatePowerShell(anyDesk, defaultOpts)).not.toContain("WARNING");
  });
});
