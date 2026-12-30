import { frameworks } from "../frameworks";
import { fileDates } from "../gitDates";
import type { ReferencePage } from "./page";

export function frameworkPages() {
  const dates = fileDates(process.cwd(), "src/content/ai-framework");
  return frameworks.map((profile) => {
    const { name, slug, href, summary, sourceFile } = profile;
    const page: ReferencePage = {
      path: href,
      imagePath: `/og${href}.png`,
      noindex: false,
      modified: dates.get(sourceFile),
      link: { name, description: summary },
    };
    return { params: { slug }, props: { profile, page } };
  });
}
