import { sourceDates } from "../gitDates";
import {
  BATCH_PATH,
  isThinRegistryArtifact,
  loadRegistryArtifacts,
  RECMD_REPO,
} from "../registry";
import { getRegistryInsight } from "../registryInsights";
import { registryOgImagePath, registryPath } from "../routes";

export function registryPages() {
  const dates = sourceDates(
    RECMD_REPO,
    BATCH_PATH,
    "src/lib/registryInsights.ts"
  );
  return loadRegistryArtifacts().map((artifact) => {
    const { name, slug, summary, category } = artifact;
    const noindex = isThinRegistryArtifact(artifact);
    const page = {
      dates: dates(Boolean(getRegistryInsight(slug))),
      imagePath: registryOgImagePath(slug),
      link: noindex ? undefined : { name, description: summary || category },
      noindex,
      path: registryPath(slug),
    };
    return { params: { slug }, props: { artifact, page } };
  });
}
