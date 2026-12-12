import { getCategoryIcon } from "@/lib/categoryIcons";
import { filteredListPath } from "@/lib/routes";

interface Category {
  id: string;
  label: string;
  count: number;
}

interface CategoryFiltersProps {
  basePath: string;
  categories: Category[];
}

export const CategoryFilters = ({
  basePath,
  categories,
}: CategoryFiltersProps) => (
  <div className="scroll-shadow-x">
    <div
      className="fade-x flex gap-2 overflow-x-auto scroll-px-12 scrollbar-hide"
      id="category-filters"
    >
      {categories.map((cat) => {
        const Icon = getCategoryIcon(cat.id);

        return (
          <a
            className="group category-filter-btn inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 font-medium text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[active=true]:!border-primary data-[active=true]:!bg-primary data-[active=true]:!text-primary-foreground"
            data-filter-id={cat.id}
            href={
              cat.id === "all" ? basePath : filteredListPath(basePath, cat.id)
            }
            key={cat.id}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{cat.label}</span>
            <span className="rounded-sm bg-muted px-1.5 text-xs tabular-nums group-data-[active=true]:bg-primary-foreground/20 group-data-[active=true]:text-primary-foreground">
              {cat.count}
            </span>
          </a>
        );
      })}
    </div>
  </div>
);
