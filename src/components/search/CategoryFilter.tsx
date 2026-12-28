import { ChevronDown, ListFilter } from "lucide-react";

import { categoryLabel } from "@/lib/references";

import type { CategoryCounts } from "./pagefindClient";

interface CategoryFilterProps {
  activeCategory: string | null;
  counts: CategoryCounts;
  pending: boolean;
  onChange: (category: string | null) => void;
}

export const CategoryFilter = ({
  activeCategory,
  counts,
  pending,
  onChange,
}: CategoryFilterProps) => {
  const categories = Object.keys(counts).filter((name) => counts[name] > 0);
  if (activeCategory && !categories.includes(activeCategory)) {
    categories.push(activeCategory);
  }
  if (!activeCategory && categories.length < 2) {
    return null;
  }
  categories.sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)));

  return (
    <label
      data-active={Boolean(activeCategory)}
      title={
        activeCategory ? categoryLabel(activeCategory) : "Filter by category"
      }
      className="category-filter relative -mr-1.5 flex h-8 min-w-0 items-center gap-1.5 rounded-md px-1.5 hover:bg-overlay/5 hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
    >
      <ListFilter aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">
        {activeCategory ? categoryLabel(activeCategory) : "All categories"}
      </span>
      <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
      <select
        aria-label="Filter by category"
        disabled={pending}
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        onChange={(event) => onChange(event.target.value || null)}
        value={activeCategory ?? ""}
      >
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {categoryLabel(category)} ({counts[category] ?? 0})
          </option>
        ))}
      </select>
    </label>
  );
};
