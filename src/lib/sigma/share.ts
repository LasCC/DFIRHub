import LZString from "lz-string";

interface ShareState {
  rule: string;
  backend: string;
  targets?: string[];
  pipeline?: string;
}

export function encodeShareState(state: ShareState): string {
  const json = JSON.stringify(state);
  return LZString.compressToEncodedURIComponent(json);
}

export function decodeShareState(hash: string): ShareState | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(hash);
    if (!json) {
      return null;
    }
    const shared = JSON.parse(json) as Partial<ShareState> | null;
    if (
      typeof shared?.rule !== "string" ||
      typeof shared.backend !== "string"
    ) {
      return null;
    }
    return {
      rule: shared.rule,
      backend: shared.backend,
      pipeline: shared.pipeline,
      targets: shared.targets,
    };
  } catch {
    return null;
  }
}
