import { CommandItem } from "@/components/ui/command";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchSummary } from "./searchResult";
import { ResultIcon } from "./SearchSources";

interface SearchResultItemProps {
  disabled?: boolean;
  hit: SearchSummary & Partial<Pick<SearchHit, "excerpt" | "pathCount">>;
  onSelect: () => void;
  query?: string;
}

export const SearchResultItem = ({
  disabled,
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
    <CommandItem
      className="palette-hit"
      disabled={disabled}
      onSelect={onSelect}
      value={hit.url}
    >
      <ResultIcon kind={hit.kind} />
      <span className="min-w-0 flex-1 max-sm:contents">
        <span
          className="line-clamp-2 wrap-anywhere font-medium"
          title={hit.title}
        >
          <HighlightedText query={query} text={hit.title} />
        </span>
        {showLocation && hit.location ? (
          <span
            className="mt-0.5 block truncate font-mono font-normal text-muted-foreground text-xs max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-2"
            title={hit.location}
          >
            <HighlightedText query={query} text={hit.location} />
          </span>
        ) : (
          hit.excerpt && (
            <span
              className="mt-0.5 block truncate text-[13px] text-muted-foreground max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-2 [&_mark]:bg-transparent [&_mark]:text-console-accent"
              dangerouslySetInnerHTML={{ __html: hit.excerpt }}
            />
          )
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-muted-foreground text-xs max-sm:col-start-3 max-sm:row-start-1 sm:max-w-[30%]">
        <span className="max-w-full truncate">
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
