import { cn } from "@/lib/utils";

import type { CategoryCounts } from "./pagefindClient";
import { categoryLabel } from "./searchResult";

interface CategoryChipsProps {
  activeCategory: string | null;
  counts: CategoryCounts;
  onChange: (category: string | null) => void;
}

export const CategoryChips = ({
  activeCategory,
  counts,
  onChange,
}: CategoryChipsProps) => {
  const categories = Object.keys(counts).filter(
    (category) => (counts[category] ?? 0) > 0
  );
  if (activeCategory && !categories.includes(activeCategory)) {
    categories.push(activeCategory);
  }
  if (!activeCategory && categories.length < 2) {
    return null;
  }
  categories.sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return (
    <fieldset className="min-w-0 shrink-0 border-border border-b">
      <legend className="sr-only">Filter by category</legend>
      <div className="scrollbar-hide fade-x fade-size-x-4 flex gap-5 overflow-x-auto scroll-px-4 px-4 sm:px-5">
        {[null, ...categories].map((category) => {
          const active = category === activeCategory;
          return (
            <button
              aria-pressed={active}
              className={cn(
                "flex h-11 shrink-0 items-center gap-1.5 border-b-2 pt-0.5 font-medium text-sm transition-colors outline-offset-[-3px]!",
                active
                  ? "border-primary text-console-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
              key={category ?? "all"}
              onClick={() => onChange(active ? null : category)}
              onMouseDown={(event) => event.preventDefault()}
              type="button"
            >
              {category ? categoryLabel(category) : "All"}
              <span className="font-normal text-xs tabular-nums">
                {category ? (counts[category] ?? 0) : total}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
};
