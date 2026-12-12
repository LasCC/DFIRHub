import { Layers, Monitor } from "lucide-react";
import { createElement } from "react";

import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCategoryStyle } from "@/lib/categoryStyles";
import { ARTIFACTS_PATH, filteredListPath } from "@/lib/routes";

interface CategoryChipProps {
  category: string;
  isCompound?: boolean;
}

export const CategoryChip = ({ category, isCompound }: CategoryChipProps) => {
  const categoryLower = category.toLowerCase();
  const style = getCategoryStyle(category);
  const compoundStyle = getCategoryStyle("compound");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-foreground text-sm transition-colors hover:bg-muted"
        href={filteredListPath(ARTIFACTS_PATH, categoryLower)}
      >
        {createElement(getCategoryIcon(categoryLower, Monitor), {
          className: `h-3.5 w-3.5 ${style.text}`,
        })}
        <span>{category}</span>
      </a>

      {isCompound && categoryLower !== "compound" && (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-foreground text-sm">
          <Layers className={`h-3.5 w-3.5 ${compoundStyle.text}`} />
          <span>Compound</span>
        </span>
      )}
    </div>
  );
};
