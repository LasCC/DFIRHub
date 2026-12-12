import fs from "node:fs";
import path from "node:path";

import * as yaml from "js-yaml";

import {
  KAPEFILES_DIRECTORY,
  KAPE_DISABLED_FOLDER,
  readKapeYaml,
  warnUnparsableKapeFile,
} from "./kapeSource";

export interface KapeModule {
  name: string;
  description: string;
}

interface RawKapeModule {
  Description?: string;
  Processors?: unknown[];
}

const MODULE_EXTENSION = ".mkape";

let moduleCache: KapeModule[] | null = null;

function listModuleFiles(directory: string): string[] {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((dirent) => {
      const fullPath = path.join(directory, dirent.name);
      if (dirent.isDirectory()) {
        return dirent.name === KAPE_DISABLED_FOLDER
          ? []
          : listModuleFiles(fullPath);
      }
      return dirent.name.endsWith(MODULE_EXTENSION) ? [fullPath] : [];
    });
}

function parseModuleFile(filePath: string): KapeModule | null {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const raw = yaml.load(readKapeYaml(content)) as RawKapeModule | null;
    if (!raw?.Processors) {
      return null;
    }
    return {
      description: raw.Description ?? "",
      name: path.basename(filePath, MODULE_EXTENSION),
    };
  } catch (error) {
    warnUnparsableKapeFile(filePath, error);
    return null;
  }
}

export function loadAllModules(): KapeModule[] {
  if (moduleCache) {
    return moduleCache;
  }
  const modulesRoot = path.join(process.cwd(), KAPEFILES_DIRECTORY, "Modules");
  if (!fs.existsSync(modulesRoot)) {
    console.warn("KapeFiles Modules directory not found:", modulesRoot);
    return [];
  }
  const modules = listModuleFiles(modulesRoot)
    .map(parseModuleFile)
    .filter((module): module is KapeModule => module !== null)
    .toSorted((left, right) => left.name.localeCompare(right.name));
  moduleCache = modules;
  return modules;
}
