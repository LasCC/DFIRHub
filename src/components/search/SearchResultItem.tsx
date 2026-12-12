import { CommandItem } from "@/components/ui/command";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchSummary } from "./searchResult";

interface SearchResultItemProps {
  hit: SearchSummary &
    Partial<Pick<SearchHit, "excerpt" | "location" | "pathCount">>;
  onSelect: () => void;
  query?: string;
}

export const SearchResultItem = ({
  hit,
  onSelect,
  query = "",
}: SearchResultItemProps) => {
  const unit = RESULT_KINDS[hit.kind].unit;
  const needle = query.toLowerCase();
  const showLocation =
    hit.title.toLowerCase().includes(needle) ||
    hit.location?.toLowerCase().includes(needle) ||
    !hit.excerpt;

  return (
    <CommandItem onSelect={onSelect} value={hit.url}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          <HighlightedText query={query} text={hit.title} />
        </span>
        {showLocation && hit.location ? (
          <span
            className="mt-1 block truncate font-mono text-muted-foreground text-xs"
            title={hit.location}
          >
            <HighlightedText query={query} text={hit.location} />
          </span>
        ) : (
          hit.excerpt && (
            <span
              className="mt-0.5 block truncate text-[13px] text-muted-foreground [&_mark]:bg-transparent [&_mark]:text-console-accent"
              dangerouslySetInnerHTML={{ __html: hit.excerpt }}
            />
          )
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-muted-foreground text-xs">
        <span className="group-data-[selected=true]:text-console-accent">
          {categoryLabel(hit.category)}
        </span>
        {Boolean(hit.pathCount) && (
          <span className="hidden tabular-nums sm:block">
            {`${hit.pathCount} ${unit}${hit.pathCount === 1 ? "" : "s"}`}
          </span>
        )}
      </span>
    </CommandItem>
  );
};
