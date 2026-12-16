import path from "node:path";

import { ARTIFACT_DESCRIPTIONS } from "../artifactDescriptions";
import { getArtifactInsight, isThinArtifact } from "../artifactInsights";
import { fileDates, pageModified } from "../gitDates";
import { loadAllTargets, TARGETS_FOLDER, targetSourcePath } from "../kapefiles";
import { KAPEFILES_DIRECTORY } from "../kapeSource";
import { artifactOgImagePath, artifactPath } from "../routes";

export function artifactPages() {
  const dates = fileDates(path.resolve(KAPEFILES_DIRECTORY), TARGETS_FOLDER);
  return loadAllTargets().map((target) => {
    const { slug, name } = target;
    const insight = getArtifactInsight(slug);
    const page = {
      modified: pageModified(
        [
          "src/pages/artifact/[slug].astro",
          ...(ARTIFACT_DESCRIPTIONS[slug]
            ? ["src/lib/artifactDescriptions.ts"]
            : []),
          ...(insight ? ["src/lib/artifactInsights.ts"] : []),
        ],
        [dates.get(targetSourcePath(target))]
      ),
      imagePath: artifactOgImagePath(slug),
      link: insight && { name, description: insight.proves },
      noindex: isThinArtifact(target),
      path: artifactPath(slug),
    };
    return { params: { slug }, props: { page, target } };
  });
}
