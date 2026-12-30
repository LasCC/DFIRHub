import { getArtifactInsight, isThinArtifact } from "../artifactInsights";
import { fileDates, importedDates, latestDate, recordDates } from "../gitDates";
import {
  getCollectionMembers,
  loadAllTargets,
  LOCAL_TARGETS,
  TARGETS_FOLDER,
  targetSourcePath,
} from "../kapefiles";
import type { KapeTarget } from "../kapefiles";
import { KAPEFILES_DIRECTORY } from "../kapeSource";
import { artifactOgImagePath, artifactPath } from "../routes";

export function artifactPages() {
  const dates = importedDates(KAPEFILES_DIRECTORY, TARGETS_FOLDER);
  const localDates = fileDates(process.cwd(), LOCAL_TARGETS);
  const insights = recordDates("src/lib/artifactInsights.ts");
  const aiInsights = recordDates("src/lib/aiToolInsights.ts");
  const descriptions = recordDates("src/lib/artifactDescriptions.ts");
  const targetDate = (target: KapeTarget) =>
    (target.sourceFolder === LOCAL_TARGETS ? localDates : dates).get(
      targetSourcePath(target)
    );
  return loadAllTargets().map((target) => {
    const { slug, name } = target;
    const insight = getArtifactInsight(slug);
    const page = {
      modified: latestDate([
        insights.get(slug),
        aiInsights.get(slug),
        descriptions.get(slug),
        targetDate(target),
        ...(target.isCompound
          ? getCollectionMembers(target).map(targetDate)
          : []),
      ]),
      imagePath: artifactOgImagePath(slug),
      link: insight && { name, description: insight.proves },
      noindex: isThinArtifact(target),
      path: artifactPath(slug),
    };
    return { params: { slug }, props: { page, target } };
  });
}
