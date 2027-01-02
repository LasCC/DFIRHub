import { referenceQuery } from "../../lib/referenceQuery";

// PowerShell and Registry exports can spell the same hive differently.
function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll("hkey_local_machine", "hklm")
    .replaceAll("hkey_current_user", "hkcu")
    .replaceAll("hklm:", "hklm")
    .replaceAll("hkcu:", "hkcu");
}

function queryTerms(text: string) {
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

interface FindingFields {
  scope?: string;
  platform?: string;
  operation?: string;
}

// Each view supplies its own searchable text. Prepare it once per finding.
export function indexFinding({
  kinds,
  scope,
  platform,
  operation = "",
  text,
}: FindingFields & { kinds: string; text: (string | null | undefined)[] }) {
  return {
    kinds: kinds.trim().split(" "),
    scope: scope?.toLowerCase(),
    platform,
    operation,
    text: normalize(text.join(" ")),
  };
}

export function findingQuery(
  query: string,
  filters: FindingFields & { category?: string } = {}
) {
  const { category, scope, platform, operation } = filters;
  const terms = queryTerms(query).filter(Boolean);
  return {
    matches(finding: ReturnType<typeof indexFinding>) {
      return (
        (!category || finding.kinds.includes(category)) &&
        (!scope || finding.scope === scope) &&
        (!platform || finding.platform === platform) &&
        (!operation ||
          (operation === "read"
            ? finding.operation === "read"
            : finding.operation.includes(operation))) &&
        terms.every((term) => finding.text.includes(term))
      );
    },
    hitsIndicator(indicator: string) {
      if (!terms.length) {
        return false;
      }
      const text = normalize(indicator);
      return terms.some((term) => text.includes(term));
    },
  };
}
