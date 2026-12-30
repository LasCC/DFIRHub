import { Bookmark, Clock3, Home, LayoutGrid } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { referenceImage, sourceImage } from "@/lib/applicationIcons";
import type { NavShortcut } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import type { SearchHitKind, SearchSummary } from "@/lib/references";

import type { CategoryCounts } from "./pagefindClient";

export function ResultIcon({ hit }: { hit: SearchSummary }) {
  const { nav } = RESULT_KINDS[hit.kind];
  return (
    <img
      alt=""
      className="palette-icon"
      src={referenceImage(hit.url, nav, hit.category)}
      width={28}
      height={28}
    />
  );
}

type Page = NavShortcut["key"] | "saved" | "recent";

const pageIcons: Partial<Record<Page, LucideIcon>> = {
  dashboard: LayoutGrid,
  home: Home,
  saved: Bookmark,
  recent: Clock3,
};

export function PageIcon({ page }: { page: Page }) {
  const Icon = pageIcons[page];
  if (Icon) {
    return (
      <span className="palette-icon" aria-hidden="true">
        <Icon className="size-4" />
      </span>
    );
  }
  return (
    <img
      className="palette-icon"
      src={sourceImage(page)}
      alt=""
      width={24}
      height={24}
    />
  );
}

const sources = Object.keys(RESULT_KINDS) as SearchHitKind[];

function showActiveSource(button: HTMLButtonElement | null) {
  button?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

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
        ref={active === null ? showActiveSource : undefined}
        aria-pressed={active === null}
        onClick={() => onChange(null)}
      >
        <LayoutGrid aria-hidden="true" size={19} />
        All
      </button>
      {sources.map((kind) => {
        const { nav, label } = RESULT_KINDS[kind];
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={active === kind}
            ref={active === kind ? showActiveSource : undefined}
            onClick={() => onChange(kind)}
          >
            {label}
            <span className="source-art">
              <img alt="" src={sourceImage(nav)} width={22} height={22} />
              {counts[kind] > 0 && <span>{counts[kind]}</span>}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
