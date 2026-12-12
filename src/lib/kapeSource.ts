export const KAPEFILES_DIRECTORY = "src/content/kapefiles";
export const KAPE_DISABLED_FOLDER = "!Disabled";

export function readKapeYaml(content: string): string {
  return content.split(/^#/mu)[0];
}

export function warnUnparsableKapeFile(filePath: string, error: unknown): void {
  console.warn(`Failed to parse ${filePath}:`, error);
}
