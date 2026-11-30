import { trackCategoryFilterUsed } from "@/lib/analytics";
import { getCategoryIcon } from "@/lib/categoryIcons";

interface Category {
  id: string;
  label: string;
  count: number;
  special?: boolean;
}

interface CategoryFiltersProps {
  basePath?: string;
  categories: Category[];
}

const allActiveClasses =
  "data-[active=true]:!border-primary data-[active=true]:!bg-primary data-[active=true]:!text-primary-foreground";
const categoryActiveClasses =
  "data-[active=true]:!border-primary data-[active=true]:!bg-primary data-[active=true]:!text-primary-foreground";

export function CategoryFilters({
  basePath = "/artifacts",
  categories,
}: CategoryFiltersProps) {
  return (
    <div className="scroll-shadow-x">
      <div
        className="fade-x flex gap-2 overflow-x-auto scroll-px-12 scrollbar-hide"
        id="category-filters"
      >
        {categories.map((cat) => {
          const Icon = getCategoryIcon(cat.id);
          const activeClasses =
            cat.id === "all" ? allActiveClasses : categoryActiveClasses;

          return (
            <a
              className={`group category-filter-btn inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 font-medium text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${activeClasses}`}
              data-filter-id={cat.id}
              data-special={cat.special ? "true" : undefined}
              href={
                cat.id === "all"
                  ? basePath
                  : cat.special
                    ? `${basePath}?filter=${cat.id}`
                    : `${basePath}?category=${cat.id}`
              }
              key={cat.id}
              onClick={() => {
                trackCategoryFilterUsed(cat.id);
              }}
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
}
