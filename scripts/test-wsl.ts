import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { generateWsl } from "../src/lib/generators";

// Run on the disposable Windows runner. Exercise DrvFS, including spaces,
// duplicate basenames, case-insensitive masks and excluded user profiles.
const distro = ["--distribution", "DFIRHubQA", "--user", "root", "--exec"];
const kernel = execFileSync("wsl.exe", [...distro, "uname", "-r"], {
  encoding: "utf-8",
}).trim();
console.log("Guest kernel", kernel);
assert.match(kernel, /WSL2/iu);
const root = mkdtempSync(path.join(tmpdir(), "DFIRHub test "));
const source = path.join(root, "sample drive");
const destination = path.join(root, "collected files");
const samples = [
  "Windows/Prefetch/EXAMPLE.PF",
  "Windows.old/Windows/Prefetch/EXAMPLE.PF",
  "Users/Test User/Browser/Default/History",
  "Users/Test User/Browser/Profile 2/History",
  "Users/Second!/Browser/Default/History",
  "Program Files/Example/subfolder/test.db",
  "Program Files/Example/test.db-wal",
];
const decoys = [
  "Windows/Prefetch/Other/EXAMPLE.PF",
  "Users/Public/Browser/Default/History",
  "Users/Test User/Browser/Profile 2/History.bak",
  "Program Files/Example/test.db.bak",
];

try {
  for (const sample of [...samples, ...decoys]) {
    const file = path.join(source, sample);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, sample);
  }
  const script = generateWsl(
    {
      name: "WSL regression",
      entries: [
        { name: "Prefetch", path: "C:\\Windows\\Prefetch", fileMask: "*.pf" },
        {
          name: "Prefetch",
          path: "C:\\Windows.old\\Windows\\Prefetch",
          fileMask: "*.pf",
        },
        {
          name: "Browser",
          path: "C:\\Users\\%user%\\Browser\\*",
          fileMask: "History",
        },
        {
          name: "Databases",
          path: "C:\\Program Files\\Example*",
          fileMask: "regex:.*\\.db(-wal)?",
          recursive: true,
        },
      ],
    },
    { source, destination }
  );
  const result = execFileSync("wsl.exe", [...distro, "/bin/bash", "-s"], {
    encoding: "utf-8",
    input: script,
  });
  console.log(result.trim());
  const files = readdirSync(destination, {
    recursive: true,
    withFileTypes: true,
  }).filter((entry) => entry.isFile());
  const copies = files.map((entry) => {
    const file = path.join(entry.parentPath, entry.name);
    const original = readFileSync(file, "utf-8");
    assert.ok(
      path
        .relative(destination, file)
        .replaceAll("\\", "/")
        .endsWith("/" + original)
    );
    return original;
  });
  assert.deepEqual(copies.toSorted(), samples.toSorted());
  console.log("Matched all expected paths and contents. No decoys collected.");
} finally {
  rmSync(root, { recursive: true, force: true });
}
