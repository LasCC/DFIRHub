import { linuxArtifacts } from "../../content/linux";
import { lastModified } from "../gitDates";
import { linuxPath } from "../routes";
import type { ReferencePage } from "./page";

export function linuxPages() {
  const modified = lastModified([
    "src/content/linux",
    "src/pages/linux/[slug].astro",
  ]);
  return linuxArtifacts.map((artifact) => {
    const { slug, name, summary } = artifact;
    const page: ReferencePage = {
      path: linuxPath(slug),
      imagePath: `/og/linux/${slug}.png`,
      modified,
      noindex: false,
      link: { name, description: summary },
    };
    return { params: { slug }, props: { artifact, page } };
  });
}
