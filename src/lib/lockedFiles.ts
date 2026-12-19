import type { ScriptEntry } from "./kapeEntries";
import { joinPathAndMask, stripTrailingBackslashes } from "./kapeEntries";

const NTFS_METAFILE =
  /(?:^|\\)\$(?:mft|mftmirr|logfile|boot|secure|j|max|bitmap|badclus|extend|usnjrnl|t|tops|txflog)(?:\\|:|$)/iu;
const SYSTEM_HIVE_DIRECTORY = /^[a-z]:\\windows\\system32\\config\\?$/iu;
const SYSTEM_HIVE_NAME =
  /^(?:sam|security|software|system|default|components|drivers|bbi|elam)(?:\.log[\d*]*|\*)?$/iu;
const ALWAYS_LOCKED_FILE =
  /(?:ntuser\.dat|usrclass\.dat|amcache\.hve|syscache\.hve|srudb\.dat|webcachev\d*\.dat|windows\.edb|pagefile\.sys|hiberfil\.sys|swapfile\.sys|\.evtx)/iu;
const LOCKED_DIRECTORY = /\\(?:winevt\\logs|sru)\\?$/iu;

function isSystemHiveEntry(entry: ScriptEntry): boolean {
  if (!SYSTEM_HIVE_DIRECTORY.test(entry.path)) {
    return false;
  }
  if (!entry.fileMask) {
    return true;
  }
  return SYSTEM_HIVE_NAME.test(entry.fileMask);
}

export function isNtfsMetadata(entry: ScriptEntry): boolean {
  return NTFS_METAFILE.test(joinPathAndMask(entry.path, entry.fileMask));
}

export function isLockedOnLiveSystem(entry: ScriptEntry): boolean {
  const combined = joinPathAndMask(
    stripTrailingBackslashes(entry.path),
    entry.fileMask
  );
  return (
    isNtfsMetadata(entry) ||
    ALWAYS_LOCKED_FILE.test(combined) ||
    LOCKED_DIRECTORY.test(entry.path) ||
    isSystemHiveEntry(entry)
  );
}
