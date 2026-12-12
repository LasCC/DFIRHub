import { lastModified, pageModified } from "../gitDates";
import {
  BATCH_PATH,
  isThinRegistryArtifact,
  loadRegistryArtifacts,
  RECMD_REPO,
} from "../registry";
import { getRegistryInsight } from "../registryInsights";
import { registryOgImagePath, registryPath } from "../routes";

export function registryPages() {
  const batchDate = lastModified([BATCH_PATH], RECMD_REPO);
  return loadRegistryArtifacts().map((artifact) => {
    const { name, slug, summary, category } = artifact;
    const noindex = isThinRegistryArtifact(artifact);
    const insight = getRegistryInsight(slug);
    const page = {
      modified: pageModified(
        [
          "src/pages/registry/[slug].astro",
          ...(insight ? ["src/lib/registryInsights.ts"] : []),
        ],
        [batchDate]
      ),
      imagePath: registryOgImagePath(slug),
      link: noindex
        ? undefined
        : { name, description: insight?.answer || summary || category },
      noindex,
      path: registryPath(slug),
    };
    return { params: { slug }, props: { artifact, page } };
  });
}
