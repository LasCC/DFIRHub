import path from "node:path";

import { latestDate, recordDates } from "../gitDates";
import {
  BATCH_PATH,
  isThinRegistryArtifact,
  loadRegistryArtifacts,
  parseRegistryBatch,
  RECMD_REPO,
} from "../registry";
import { getRegistryInsight } from "../registryInsights";
import { registryOgImagePath, registryPath } from "../routes";

export function registryPages() {
  const dates = recordDates(BATCH_PATH, process.cwd(), {
    directory: path.relative(process.cwd(), RECMD_REPO),
    records: (source) =>
      new Map(
        parseRegistryBatch(source).map((artifact) => [
          artifact.slug,
          JSON.stringify(artifact),
        ])
      ),
  });
  const insights = recordDates("src/lib/registryInsights.ts");
  return loadRegistryArtifacts().map((artifact) => {
    const { name, slug, summary, category } = artifact;
    const noindex = isThinRegistryArtifact(artifact);
    const insight = getRegistryInsight(slug);
    const page = {
      modified: latestDate([insights.get(slug), dates.get(slug)]),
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
