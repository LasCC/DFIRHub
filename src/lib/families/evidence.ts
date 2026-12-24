import { catalogs, evidence } from "../evidence";
import { fileDates, pageModified } from "../gitDates";
import type { ReferencePage } from "./page";

export function evidencePages() {
  const dates = new Map(
    catalogs.map(({ id }) => [
      id,
      fileDates(process.cwd(), `src/content/${id}`),
    ])
  );
  return evidence.map((artifact) => {
    const {
      slug,
      name,
      summary,
      catalog: { id: platform },
      href,
    } = artifact;
    const page: ReferencePage = {
      path: href,
      imagePath: `/og${href}.png`,
      modified: pageModified(
        ["src/pages/[platform]/[slug].astro"],
        [dates.get(platform)?.get(artifact.sourceFile)]
      ),
      noindex: false,
      link: { name, description: summary },
    };
    return { params: { platform, slug }, props: { artifact, page } };
  });
}
