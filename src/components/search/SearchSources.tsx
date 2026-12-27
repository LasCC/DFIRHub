import { LayoutGrid } from "lucide-react";

import { NAV_ICONS } from "@/components/layout/navigationIcons";
import { applicationIconForPath } from "@/lib/applicationIcons";
import { RESULT_KINDS } from "@/lib/references";
import type { SearchHitKind } from "@/lib/references";

import type { CategoryCounts } from "./pagefindClient";

export const ResultIcon = ({
  kind,
  url,
}: {
  kind: SearchHitKind;
  url: string;
}) => {
  const image = applicationIconForPath(url);
  const { nav } = RESULT_KINDS[kind];
  const Icon = NAV_ICONS[nav];
  return (
    <span className="palette-icon" data-source={nav} aria-hidden="true">
      {image ? (
        <img src={image} alt="" width={21} height={21} />
      ) : (
        <Icon className="size-4" />
      )}
    </span>
  );
};

const sources = Object.keys(RESULT_KINDS) as SearchHitKind[];

export function SearchSources({
  active,
  counts,
  onChange,
}: {
  active: SearchHitKind | null;
  counts: CategoryCounts;
  onChange: (kind: SearchHitKind | null) => void;
}) {
  return (
    <fieldset
      className="palette-sources scrollbar-none fade-x min-w-0"
      aria-label="Search in"
      // A mouse wheel only scrolls vertically, and there is no bar to drag.
      onWheel={({ currentTarget, deltaX, deltaY }) => {
        if (Math.abs(deltaY) > Math.abs(deltaX)) {
          currentTarget.scrollLeft += deltaY;
        }
      }}
    >
      <button
        type="button"
        aria-pressed={active === null}
        onClick={() => onChange(null)}
      >
        <LayoutGrid aria-hidden="true" size={14} className="max-sm:hidden" />{" "}
        All
      </button>
      {sources.map((kind) => {
        const { nav, label } = RESULT_KINDS[kind];
        const Icon = NAV_ICONS[nav];
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={active === kind}
            data-source={nav}
            onClick={(event) => {
              event.currentTarget.scrollIntoView({
                block: "nearest",
                inline: "nearest",
              });
              onChange(kind);
            }}
          >
            <Icon aria-hidden="true" className="size-3.5 max-sm:hidden" />
            {label}
            {counts[kind] > 0 && (
              <span className="text-[11px] tabular-nums max-sm:hidden">
                {counts[kind]}
              </span>
            )}
          </button>
        );
      })}
    </fieldset>
  );
}
