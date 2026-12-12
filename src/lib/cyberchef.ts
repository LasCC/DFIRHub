// CyberChef URL generator for DFIRHub
// Generates deep links to CyberChef with pre-configured recipes

import type { KapeTarget } from "./kapefiles";

const CYBERCHEF_BASE = "https://gchq.github.io/CyberChef";

interface CyberChefRecipe {
  id: string;
  name: string;
  description: string;
  recipe: string; // JSON-encoded recipe
  patterns: RegExp[]; // Artifact name patterns this applies to
}

// Pre-defined recipes for common forensic decoding tasks
const recipes: CyberChefRecipe[] = [
  {
    id: "rot13",
    name: "ROT13 Decode",
    description: "Decode ROT13 encoded strings (e.g., UserAssist)",
    recipe: JSON.stringify([{ op: "ROT13", args: [true, true, false, 13] }]),
    patterns: [/userassist/iu],
  },
  {
    id: "base64",
    name: "Base64 Decode",
    description: "Decode Base64 encoded data",
    recipe: JSON.stringify([
      { op: "From Base64", args: ["A-Za-z0-9+/=", true, false] },
    ]),
    patterns: [/base64/iu, /encoded/iu, /powershell.*log/iu],
  },
  {
    id: "hex",
    name: "Hex Decode",
    description: "Decode hexadecimal data",
    recipe: JSON.stringify([{ op: "From Hex", args: ["Auto"] }]),
    patterns: [/hex/iu, /registry.*value/iu],
  },
  {
    id: "url-decode",
    name: "URL Decode",
    description: "Decode URL-encoded strings",
    recipe: JSON.stringify([{ op: "URL Decode", args: [] }]),
    patterns: [/url/iu, /browser.*history/iu, /download/iu],
  },
  {
    id: "unicode",
    name: "Unicode Decode",
    description: "Decode Unicode escape sequences",
    recipe: JSON.stringify([
      { op: "Unescape Unicode Characters", args: ["\\u"] },
    ]),
    patterns: [/unicode/iu, /powershell/iu],
  },
  {
    id: "timestamps",
    name: "Windows FILETIME",
    description: "Convert Windows FILETIME to readable date",
    recipe: JSON.stringify([
      {
        op: "Windows Filetime to UNIX Timestamp",
        args: ["Nanoseconds (ns)", "Seconds (s)"],
      },
      { op: "From UNIX Timestamp", args: ["Seconds (s)"] },
    ]),
    patterns: [/filetime/iu, /timestamp/iu, /mft/iu, /ntfs/iu, /prefetch/iu],
  },
  {
    id: "guid",
    name: "Parse GUID",
    description: "Parse and format GUID bytes",
    recipe: JSON.stringify([
      { op: "From Hex", args: ["Auto"] },
      { op: "Change IP format", args: ["Raw", "Dotted Decimal"] },
    ]),
    patterns: [/guid/iu, /uuid/iu],
  },
  {
    id: "registry-binary",
    name: "Registry Binary",
    description: "Decode binary registry values",
    recipe: JSON.stringify([
      { op: "From Hex", args: ["Auto"] },
      { op: "Decode text", args: ["UTF-16LE (1200)"] },
    ]),
    patterns: [/registry/iu, /ntuser/iu, /usrclass/iu, /sam\b/iu],
  },
  {
    id: "sid",
    name: "Windows SID",
    description: "Parse Windows Security Identifier",
    recipe: JSON.stringify([{ op: "From Hex", args: ["Auto"] }]),
    patterns: [/sid/iu, /security.*identifier/iu, /sam\b/iu],
  },
  {
    id: "xor-bruteforce",
    name: "XOR Brute Force",
    description: "Brute force single-byte XOR encryption",
    recipe: JSON.stringify([
      {
        op: "XOR Brute Force",
        args: [100, "Standard", false, "string", "", 0],
      },
    ]),
    patterns: [/xor/iu, /encrypted/iu, /obfuscated/iu],
  },
  {
    id: "gunzip",
    name: "Gunzip Decompress",
    description: "Decompress gzip compressed data",
    recipe: JSON.stringify([{ op: "Gunzip", args: [] }]),
    patterns: [/gzip/iu, /\.gz/iu, /compressed/iu],
  },
  {
    id: "deflate",
    name: "Raw Inflate",
    description: "Decompress raw deflate data",
    recipe: JSON.stringify([
      { op: "Raw Inflate", args: [0, 0, "Adaptive", false, false] },
    ]),
    patterns: [/deflate/iu, /compressed/iu],
  },
];

// Get applicable recipes for an artifact
function getRecipesForArtifact(artifactName: string): CyberChefRecipe[] {
  return recipes.filter((recipe) =>
    recipe.patterns.some((pattern) => pattern.test(artifactName))
  );
}

export function getRecipesForTarget(target: KapeTarget): CyberChefRecipe[] {
  const searchText = [
    target.name,
    target.description,
    target.category,
    ...target.entries.map(
      (entry) => `${entry.name} ${entry.path} ${entry.fileMask || ""}`
    ),
    ...target.referencedTargets,
  ].join(" ");
  return getRecipesForArtifact(searchText);
}

// Generate CyberChef URL with recipe
export function generateCyberChefUrl(recipe: CyberChefRecipe): string {
  const params = new URLSearchParams();
  params.set("recipe", recipe.recipe);
  return `${CYBERCHEF_BASE}/#${params.toString()}`;
}
