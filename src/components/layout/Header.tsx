import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Clock3,
  Menu,
  PanelLeft,
  X,
} from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage, sourceImage } from "@/lib/applicationIcons";
import {
  CATALOG_CATEGORY_CHANGE,
  DASHBOARD_ITEM,
  LANDING_NAV_ITEMS,
  NAV_ITEMS,
} from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import {
  ARTIFACTS_PATH,
  categoryPath,
  DASHBOARD_PATH,
  filteredListPath,
  HOME_PATH,
} from "@/lib/routes";
import { GITHUB_URL } from "@/lib/site";

import { useLibraryState } from "../reference/library";
import { Search } from "../search/Search";
import { GitHubMark } from "../ui/GitHubMark";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { librarySections } from "./librarySections";
import { NAV_ICONS } from "./navigationIcons";
import { ThemeToggle } from "./ThemeToggle";

import "./shell.css";

interface HeaderProps {
  currentPath: string;
  sectionCounts: Record<string, number>;
  breadcrumbs?: { name: string; path: string; label?: string }[];
  collection: boolean;
}

function Brand({ lazy = false }: { lazy?: boolean }) {
  return (
    <a aria-label="DFIRHub home" className="brand-link" href={HOME_PATH}>
      <img
        alt=""
        height="32"
        loading={lazy ? "lazy" : undefined}
        src="/favicon.svg"
        width="32"
      />
      <span>DFIRHub</span>
    </a>
  );
}

function section({ currentPath, collection }: HeaderProps) {
  if (collection) {
    return "collections";
  }
  if (
    currentPath.startsWith("/category/") ||
    currentPath.startsWith("/artifact/")
  ) {
    return "artifacts";
  }
  return [DASHBOARD_ITEM, ...NAV_ITEMS].find(
    ({ href }) => currentPath === href || currentPath.startsWith(`${href}/`)
  )?.key;
}

const workspaceSources = NAV_ITEMS.filter((item) => item.key !== "converter");
const landingSources = LANDING_NAV_ITEMS.filter(
  (item) => item.key !== "converter"
);
const converter = NAV_ITEMS.find((item) => item.key === "converter");

interface NavigationProps {
  currentPath: string;
  sectionCounts: HeaderProps["sectionCounts"];
  active: ReturnType<typeof section>;
  currentSection?: { name: string; path: string };
  library: ReturnType<typeof useLibraryState>;
  onNavigate?: () => void;
  expandable?: boolean;
}

const libraryViews = [
  { href: DASHBOARD_PATH, label: "Dashboard", Icon: NAV_ICONS.dashboard },
  { href: `${DASHBOARD_PATH}?view=saved`, label: "Saved", Icon: Bookmark },
  { href: `${DASHBOARD_PATH}?view=recent`, label: "Recent", Icon: Clock3 },
];

function LibraryLinks({
  active,
  library,
  onNavigate,
  mobile = false,
}: NavigationProps & { mobile?: boolean }) {
  const view =
    library.view === "saved" || library.view === "recent"
      ? `?view=${library.view}`
      : "";
  return libraryViews.map(({ href, label, Icon }) => {
    const name = mobile && label === "Dashboard" ? "Library" : label;
    return (
      <a
        key={href}
        aria-current={
          active === "dashboard" && href === DASHBOARD_PATH + view
            ? "page"
            : undefined
        }
        aria-label={name}
        href={href}
        onClick={onNavigate}
        title={name}
      >
        <Icon aria-hidden="true" className="nav-glyph" />
        <span className="nav-text">{name}</span>
        {!mobile && label === "Saved" && library.bookmarks.length > 0 && (
          <span className="rail-count">{library.bookmarks.length}</span>
        )}
      </a>
    );
  });
}

function useCurrentSection({
  breadcrumbs,
  currentPath,
  collection,
}: HeaderProps) {
  const [filter, setFilter] = useState<{ name: string; path: string }>();
  useEffect(() => {
    const select = document.querySelector<HTMLSelectElement>(
      "[data-category-select]"
    );
    if (!select) {
      return;
    }
    const update = () => {
      const name = select.selectedOptions[0]?.dataset.label;
      setFilter(
        name
          ? {
              name,
              path:
                currentPath === ARTIFACTS_PATH
                  ? categoryPath(select.value)
                  : filteredListPath(currentPath, select.value),
            }
          : undefined
      );
    };
    update();
    window.addEventListener(CATALOG_CATEGORY_CHANGE, update);
    return () => window.removeEventListener(CATALOG_CATEGORY_CHANGE, update);
  }, [currentPath]);
  if (collection) {
    return breadcrumbs?.at(-1);
  }
  return (
    filter ??
    breadcrumbs?.find(
      ({ path }) => path.startsWith("/category/") || path.includes("?category=")
    )
  );
}

function revealSection(node: HTMLDivElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

function LibrarySection({
  item,
  active,
  onNavigate,
  currentSection,
  currentPath,
  sectionCounts,
  expandable = true,
}: NavigationProps & { item: typeof DASHBOARD_ITEM }) {
  const { key, label, href } = item;
  const selected = active === key;
  const current = selected ? currentSection : undefined;
  const [expanded, setExpanded] = useState(selected);
  const id = useId();
  const links = selected || expandable ? librarySections(item, current) : [];
  const isIndex = currentPath === href;
  const sectionState = isIndex && !current ? "page" : "location";
  const unit =
    key === "collections"
      ? "target"
      : key === "eventlogs"
        ? "event"
        : key === "ai-framework"
          ? "finding"
          : "artifact";
  return (
    <div
      className="nav-section"
      ref={expanded ? revealSection : undefined}
      style={{ "--nav-accent": `var(--${key})` } as CSSProperties}
    >
      <div className="nav-entry" data-active={selected || undefined}>
        <a
          aria-current={selected ? sectionState : undefined}
          aria-label={label}
          href={href}
          onClick={onNavigate}
          title={label}
        >
          <img
            alt=""
            className="nav-glyph"
            loading="lazy"
            width="21"
            height="21"
            src={sourceImage(key)}
          />
          <span className="nav-text">{label}</span>
        </a>
        {expandable && links.length > 0 && (
          <button
            type="button"
            className="nav-disclosure"
            aria-label={`${expanded ? "Collapse" : "Expand"} ${label}`}
            aria-controls={id}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronRight aria-hidden="true" size={14} />
          </button>
        )}
      </div>
      {links.length > 0 && (
        <div className="nav-children" id={id} hidden={!expanded}>
          {expanded &&
            links.map(({ name, path }) => {
              const count = sectionCounts[path];
              const description = `${count} ${unit}${count === 1 ? "" : "s"}`;
              return (
                <a
                  key={path}
                  href={path}
                  title={`${name} (${description})`}
                  onClick={onNavigate}
                  aria-current={
                    current?.path === path
                      ? currentPath === path || isIndex
                        ? "page"
                        : "location"
                      : undefined
                  }
                >
                  <img
                    alt=""
                    loading="lazy"
                    src={referenceImage(path, key, name)}
                    width="18"
                    height="18"
                  />
                  <span className="nav-child-name">{name}</span>
                  <span aria-hidden="true" className="nav-total">
                    {count}
                  </span>
                </a>
              );
            })}
        </div>
      )}
    </div>
  );
}

function Navigation(props: NavigationProps) {
  const { active, currentPath, library, onNavigate } = props;
  const sources = currentPath === HOME_PATH ? landingSources : workspaceSources;
  const { recent, view } = library;
  const personal =
    active === "dashboard" && (view === "recent" || view === "saved");
  const previous = personal
    ? []
    : recent.filter(({ url }) => url !== currentPath).slice(0, 3);
  return (
    <nav aria-label="Main navigation" className="rail-links">
      <div className="rail-list fade-y">
        <h2 className="sr-only">Workspace</h2>
        <LibraryLinks {...props} />
        <h2>Library</h2>
        {sources.map((item) => (
          <LibrarySection key={item.key} item={item} {...props} />
        ))}
        {previous.length > 0 && (
          <div className="rail-recent">
            <h2>Recently viewed</h2>
            {previous.map(({ kind, url, title }) => (
              <a key={url} href={url} title={title} onClick={onNavigate}>
                <img
                  alt=""
                  loading="lazy"
                  src={referenceImage(url, RESULT_KINDS[kind].nav)}
                  width="16"
                  height="16"
                />
                <span>{title}</span>
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="rail-base">
        {converter && (
          <LibrarySection
            item={{ ...converter, label: "Sigma converter" }}
            {...props}
          />
        )}
        <a
          className="rail-github"
          href={GITHUB_URL}
          rel="noopener noreferrer"
          target="_blank"
          aria-label="DFIRHub on GitHub (opens in new tab)"
        >
          <GitHubMark className="nav-glyph" />
          <span className="nav-text">GitHub</span>
          <ArrowUpRight className="external" size={14} aria-hidden="true" />
        </a>
      </div>
    </nav>
  );
}

const drawerId = "navigation-menu";
// React's button types do not yet include the HTML invoker attributes.
const openMenu = { command: "show-modal", commandfor: drawerId };

function DrawerBehavior({
  dialog,
  onClose,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  onClose: () => void;
}) {
  const modalRef = useModalDialog(onClose);
  // The dialog already exists in the HTML. Attach the normal modal behavior
  // to that same element so an early tap keeps its focus and animation.
  useLayoutEffect(() => {
    modalRef.current = dialog.current;
  }, [dialog, modalRef]);
  useEffect(() => {
    const wide = matchMedia("(min-width: 1000px)");
    const close = () => {
      if (wide.matches) {
        dialog.current?.close();
      }
    };
    close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [dialog]);
  return null;
}

export function Header(props: HeaderProps) {
  const { currentPath, breadcrumbs } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  // Until React takes over, let the browser own the open state. The HTML
  // must include the links even if the dialog has not been opened yet.
  const [drawer, setDrawer] = useState<boolean>();
  const closeDrawer = () => setDrawer(false);
  useLayoutEffect(() => {
    setDrawer(dialog.current?.open ?? false);
  }, []);
  const [compact, setCompact] = useState(false);
  const library = useLibraryState();
  const landing = currentPath === HOME_PATH;
  const active = section(props);
  const title = NAV_ITEMS.find((item) => item.key === active)?.label;
  const currentSection = useCurrentSection(props);
  const nav = {
    active,
    currentPath,
    library,
    currentSection,
    sectionCounts: props.sectionCounts,
  };
  const trail = breadcrumbs ?? [
    { name: "Workspace", path: DASHBOARD_PATH },
    { name: title ?? "Page not found", path: currentPath },
  ];
  useEffect(() => {
    const update = () =>
      setCompact(document.documentElement.hasAttribute("data-rail"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributeFilter: ["data-rail"],
    });
    return () => observer.disconnect();
  }, []);
  const resize = () => {
    const collapsed = document.documentElement.toggleAttribute("data-rail");
    setCompact(collapsed);
    try {
      localStorage.setItem("dfirhub-rail", collapsed ? "compact" : "expanded");
    } catch {
      /* Still usable without storage. */
    }
  };
  return (
    <>
      {!landing && (
        <aside className="workspace-rail">
          <div className="rail-brand">
            <Brand lazy />
          </div>
          <Navigation {...nav} />
        </aside>
      )}
      <dialog
        aria-label="Navigation"
        className="nav-drawer scrollbar-thin"
        closedby="any"
        id={drawerId}
        ref={dialog}
        suppressHydrationWarning
      >
        <div className="rail-brand">
          <Brand lazy />
          <form method="dialog">
            <button
              aria-label="Close navigation menu"
              className="chrome-action"
              type="submit"
            >
              <X size={18} />
            </button>
          </form>
        </div>
        {drawer && <DrawerBehavior dialog={dialog} onClose={closeDrawer} />}
        {drawer !== false && (
          <>
            <div className="drawer-theme" inert={!drawer}>
              <ThemeToggle />
            </div>
            <Navigation
              {...nav}
              expandable={!!drawer}
              onNavigate={closeDrawer}
            />
          </>
        )}
      </dialog>
      <header
        className={
          landing
            ? "landing-bar"
            : active === "dashboard"
              ? "workspace-bar library-bar"
              : "workspace-bar"
        }
      >
        <div className="bar-content">
          <button
            {...openMenu}
            type="button"
            aria-label="Open navigation menu"
            aria-controls={drawerId}
            aria-expanded={drawer}
            aria-haspopup="dialog"
            className="chrome-action open-drawer"
            onClick={(event) => {
              event.preventDefault();
              setDrawer(true);
            }}
          >
            <Menu size={19} />
          </button>
          {landing ? (
            <>
              <Brand />
              <nav className="landing-nav" aria-label="Main navigation">
                <button type="button" popoverTarget="landing-library">
                  Library <ChevronDown size={14} aria-hidden="true" />
                </button>
                <div popover="auto" id="landing-library">
                  {landingSources.map(({ key, href, label }) => (
                    <a key={href} href={href}>
                      <img
                        alt=""
                        loading="lazy"
                        width="24"
                        height="24"
                        src={sourceImage(key)}
                      />
                      {label}
                    </a>
                  ))}
                </div>
                <a href="#activities">By activity</a>
                {converter && <a href={converter.href}>Sigma converter</a>}
              </nav>
            </>
          ) : (
            <>
              <button
                type="button"
                className="chrome-action resize-rail"
                onClick={resize}
                aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
                title={compact ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!compact}
              >
                <PanelLeft size={17} />
              </button>
              <span className="bar-rule" />
              {active === "dashboard" ? (
                <nav aria-label="Library views" className="mobile-library">
                  <LibraryLinks {...nav} mobile />
                </nav>
              ) : (
                <nav className="workspace-crumb" aria-label="Breadcrumb">
                  {trail.map(({ name, path, label }, index) =>
                    index === trail.length - 1 ? (
                      <span
                        key={`current-${path}`}
                        aria-current="page"
                        title={name}
                      >
                        {label ?? name}
                      </span>
                    ) : (
                      <span key={path}>
                        <a href={path} title={name}>
                          {label ?? name}
                        </a>
                        <ChevronRight aria-hidden="true" size={13} />
                      </span>
                    )
                  )}
                </nav>
              )}
            </>
          )}
          <div className="bar-tools">
            <Search
              currentPath={currentPath}
              bookmarks={library.bookmarks}
              recent={library.recent}
            />
            <KeyboardShortcuts showButton={!landing} />
            <ThemeToggle />
            {landing && (
              <a className="launch-dashboard" href={DASHBOARD_PATH}>
                Dashboard <ArrowRight aria-hidden="true" size={16} />
              </a>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
