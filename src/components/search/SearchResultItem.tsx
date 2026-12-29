import { BookmarkCheck } from "lucide-react";

import { CommandItem } from "@/components/ui/command";
import { referenceQuery } from "@/lib/referenceQuery";
import { categoryLabel, RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import { ResultIcon } from "./SearchSources";

interface SearchResultItemProps {
  disabled?: boolean;
  hit: SearchSummary & Partial<Pick<SearchHit, "excerpt" | "pathCount">>;
  onSelect: () => void;
  query?: string;
  saved?: boolean;
}

export const SearchResultItem = ({
  disabled,
  hit,
  onSelect,
  query = "",
  saved,
}: SearchResultItemProps) => {
  const unit = RESULT_KINDS[hit.kind].unit;
  const { needle } = referenceQuery(query);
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
      <ResultIcon hit={hit} />
      <span className="min-w-0 flex-1">
        <span
          className="line-clamp-2 wrap-anywhere font-medium"
          title={hit.title}
        >
          <HighlightedText query={query} text={hit.title} />
          {saved && (
            <BookmarkCheck
              aria-label="Saved"
              className="ml-1.5 inline size-3.5 align-[-0.1em] text-console-accent"
            />
          )}
        </span>
        {showLocation && hit.location ? (
          <span
            className="mt-0.5 block truncate font-mono font-normal text-muted-foreground text-xs"
            title={hit.location}
          >
            <HighlightedText query={query} text={hit.location} />
          </span>
        ) : hit.excerpt ? (
          <span
            className="mt-0.5 block truncate text-[13px] text-muted-foreground [&_mark]:bg-transparent [&_mark]:text-console-accent"
            dangerouslySetInnerHTML={{ __html: hit.excerpt }}
          />
        ) : (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {hit.description || (
              <span className="min-[52rem]:hidden">
                {categoryLabel(hit.category)}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="hit-category">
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
