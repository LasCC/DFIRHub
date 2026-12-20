import { NAV_ICONS } from "@/components/layout/navigationIcons";
import { CommandItem } from "@/components/ui/command";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchSummary } from "./searchResult";

interface SearchResultItemProps {
  disabled?: boolean;
  hit: SearchSummary &
    Partial<Pick<SearchHit, "excerpt" | "location" | "pathCount">>;
  onSelect: () => void;
  query?: string;
}

const RESULT_ICONS = {
  Artifact: NAV_ICONS.artifacts,
  Collection: NAV_ICONS.collections,
  EventLog: NAV_ICONS.eventlogs,
  Registry: NAV_ICONS.registry,
};

export const SearchResultItem = ({
  disabled,
  hit,
  onSelect,
  query = "",
}: SearchResultItemProps) => {
  const Icon = RESULT_ICONS[hit.kind];
  const unit = RESULT_KINDS[hit.kind].unit;
  const needle = query.toLowerCase();
  const showLocation =
    hit.title.toLowerCase().includes(needle) ||
    hit.location?.toLowerCase().includes(needle) ||
    !hit.excerpt;

  return (
    <CommandItem disabled={disabled} onSelect={onSelect} value={hit.url}>
      <Icon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground group-data-[selected=true]:text-console-accent"
      />
      <span className="min-w-0 flex-1">
        <span
          className="line-clamp-2 wrap-anywhere font-medium"
          title={hit.title}
        >
          <HighlightedText query={query} text={hit.title} />
        </span>
        {showLocation && hit.location ? (
          <span
            className="mt-0.5 block truncate font-mono font-normal text-muted-foreground text-xs"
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
      <span className="flex max-w-[30%] shrink-0 flex-col items-end gap-0.5 text-muted-foreground text-xs">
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
