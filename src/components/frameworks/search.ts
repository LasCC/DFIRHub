import { referenceQuery } from "../../lib/referenceQuery";
// PowerShell and Registry exports can spell the same hive differently.
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll("hkey_local_machine", "hklm")
    .replaceAll("hkey_current_user", "hkcu")
    .replaceAll("hklm:", "hklm")
    .replaceAll("hkcu:", "hkcu");
}

export function queryTerms(text: string) {
  return referenceQuery(normalize(text)).terms.map((term) => {
    if (term === "regkey" || term === "regkeys") {
      return "registry";
    }
    if (["commands", "processes", "tools", "files", "logs"].includes(term)) {
      return term === "processes" ? "process" : term.slice(0, -1);
    }
    return term;
  });
}
