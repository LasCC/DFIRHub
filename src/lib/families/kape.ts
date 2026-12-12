import path from "node:path";

import { getArtifactInsight, isThinArtifact } from "../artifactInsights";
import { fileDates } from "../gitDates";
import { loadAllTargets, TARGETS_FOLDER, targetSourcePath } from "../kapefiles";
import { KAPEFILES_DIRECTORY } from "../kapeSource";
import { artifactOgImagePath, artifactPath } from "../routes";

export function artifactPages() {
  const dates = fileDates(path.resolve(KAPEFILES_DIRECTORY), TARGETS_FOLDER);
  return loadAllTargets().map((target) => {
    const { slug, name } = target;
    const insight = getArtifactInsight(slug);
    const page = {
      dates: dates.get(targetSourcePath(target)),
      imagePath: artifactOgImagePath(slug),
      link: insight && { name, description: insight.proves },
      noindex: isThinArtifact(target),
      path: artifactPath(slug),
    };
    return { params: { slug }, props: { page, target } };
  });
}
