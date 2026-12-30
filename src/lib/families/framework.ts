import { frameworks } from "../frameworks";
import { fileDates, pageModified } from "../gitDates";
import type { ReferencePage } from "./page";

export function frameworkPages() {
  const dates = fileDates(process.cwd(), "src/content/ai-framework");
  return frameworks.map((profile) => {
    const { name, slug, href, summary, sourceFile } = profile;
    const page: ReferencePage = {
      path: href,
      imagePath: `/og${href}.png`,
      noindex: false,
      modified: pageModified(
        ["src/pages/ai-framework/[slug].astro", "src/components/frameworks"],
        [dates.get(sourceFile)]
      ),
      link: { name, description: summary },
    };
    return { params: { slug }, props: { profile, page } };
  });
}
