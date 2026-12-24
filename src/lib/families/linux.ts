import { fileDates, pageModified } from "../gitDates";
import { LINUX_DIRECTORY, linuxArtifacts } from "../linux";
import { linuxPath } from "../routes";
import type { ReferencePage } from "./page";

export function linuxPages() {
  const dates = fileDates(process.cwd(), LINUX_DIRECTORY);
  return linuxArtifacts.map((artifact) => {
    const { slug, name, summary } = artifact;
    const page: ReferencePage = {
      path: linuxPath(slug),
      imagePath: `/og/linux/${slug}.png`,
      modified: pageModified(
        ["src/pages/linux/[slug].astro"],
        [dates.get(artifact.sourceFile)]
      ),
      noindex: false,
      link: { name, description: summary },
    };
    return { params: { slug }, props: { artifact, page } };
  });
}
