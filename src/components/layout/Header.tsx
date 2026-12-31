import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Clock3,
  LayoutGrid,
  Menu,
  PanelLeft,
  Search as SearchIcon,
  X,
} from "lucide-react";
import type { CSSProperties } from "react";

import { referenceImage, sourceImage } from "@/lib/applicationIcons";
import { DASHBOARD_ITEM, LANDING_NAV_ITEMS, NAV_ITEMS } from "@/lib/navigation";
import {
  ARTIFACTS_PATH,
  DASHBOARD_PATH,
  HOME_PATH,
  SEARCH_QUERY_PARAM,
} from "@/lib/routes";
import { GITHUB_URL } from "@/lib/site";

import { GitHubMark } from "../ui/GitHubMark";
import { ShortcutModifier } from "../ui/ShortcutModifier";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { librarySections } from "./librarySections";
import { ThemeToggle } from "./ThemeToggle";

import "./shell.css";
import "../search/palette.css";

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
}

const libraryViews = [
  { href: DASHBOARD_PATH, label: "Dashboard", Icon: LayoutGrid },
  { href: `${DASHBOARD_PATH}?view=saved`, label: "Saved", Icon: Bookmark },
  { href: `${DASHBOARD_PATH}?view=recent`, label: "Recent", Icon: Clock3 },
];

function LibraryLinks({
  active,
  mobile = false,
}: Pick<NavigationProps, "active"> & { mobile?: boolean }) {
  return libraryViews.map(({ href, label, Icon }) => {
    const name = mobile && label === "Dashboard" ? "Library" : label;
    return (
      <a
        key={href}
        aria-current={
          active === "dashboard" && href === DASHBOARD_PATH ? "page" : undefined
        }
        aria-label={name}
        data-view-link={label.toLowerCase()}
        href={href}
        title={name}
      >
        <Icon aria-hidden="true" className="nav-glyph" />
        <span className="nav-text">{name}</span>
        {!mobile && label === "Saved" && <span className="rail-count" />}
      </a>
    );
  });
}

function getCurrentSection({ breadcrumbs, collection }: HeaderProps) {
  if (collection) {
    return breadcrumbs?.at(-1);
  }
  return breadcrumbs?.find(
    ({ path }) => path.startsWith("/category/") || path.includes("?category=")
  );
}

function LibrarySection({
  item,
  active,
  currentSection,
  currentPath,
  sectionCounts,
}: NavigationProps & { item: typeof DASHBOARD_ITEM }) {
  const { key, label, href } = item;
  const selected = active === key;
  const current = selected ? currentSection : undefined;
  const links = librarySections(item, current);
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
      data-source={key}
      style={{ "--nav-accent": `var(--${key})` } as CSSProperties}
    >
      <div className="nav-entry" data-active={selected || undefined}>
        <a
          aria-current={selected ? sectionState : undefined}
          aria-label={label}
          href={href}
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
      </div>
      {links.length > 0 && (
        <details open={selected}>
          <summary className="nav-disclosure">
            <span className="sr-only">
              <span className="expand">Expand</span>
              <span className="collapse-section">Collapse</span> {label}
            </span>
            <ChevronRight aria-hidden="true" size={14} />
          </summary>
          <div className="nav-children">
            {links.map(({ name, path }) => {
              const count = sectionCounts[path];
              const description = `${count} ${unit}${count === 1 ? "" : "s"}`;
              return (
                <a
                  key={path}
                  href={path}
                  title={`${name} (${description})`}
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
        </details>
      )}
    </div>
  );
}

function Navigation(props: NavigationProps) {
  const sources =
    props.currentPath === HOME_PATH ? landingSources : workspaceSources;
  return (
    <nav aria-label="Main navigation" className="rail-links">
      <div className="rail-list fade-y">
        <h2 className="sr-only">Workspace</h2>
        <LibraryLinks {...props} />
        <h2>Library</h2>
        {sources.map((item) => (
          <LibrarySection key={item.key} item={item} {...props} />
        ))}
        <div className="rail-recent" hidden>
          <h2>Recently viewed</h2>
        </div>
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

const openSearch = { command: "show-modal", commandfor: "quick-find" };

function SearchTrigger() {
  return (
    <>
      <button
        {...openSearch}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        aria-label="Open search dialog"
        className="focus-ring inline-flex size-9 items-center justify-center gap-2 rounded-lg text-muted-foreground text-sm transition-colors sm:h-[34px] sm:w-auto sm:border sm:bg-card sm:px-2.5"
        data-search-trigger
        type="button"
      >
        <SearchIcon aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Quick find</span>
        <kbd
          aria-hidden="true"
          className="kbd ml-1 shrink-0 gap-1 max-sm:hidden!"
        >
          <ShortcutModifier />
          <span>K</span>
        </kbd>
      </button>
      <dialog
        id="quick-find"
        aria-label="Search DFIRHub"
        className="palette-dialog flex-col overflow-hidden text-foreground"
        closedby="any"
      >
        <form
          className="command-field flex shrink-0 items-center"
          action={ARTIFACTS_PATH}
        >
          <SearchIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-console-accent"
          />
          <input
            aria-label="Search DFIRHub"
            autoComplete="off"
            name={SEARCH_QUERY_PARAM}
            className="min-w-0 flex-1 bg-transparent caret-console-accent outline-none!"
            placeholder="Artifacts, paths or IDs"
          />
          <button
            type="submit"
            className="focus-ring rounded-sm px-2 py-1 text-sm"
          >
            Search
          </button>
        </form>
      </dialog>
    </>
  );
}

export function Header(props: HeaderProps) {
  const { currentPath, breadcrumbs } = props;
  const landing = currentPath === HOME_PATH;
  const active = section(props);
  const title = NAV_ITEMS.find((item) => item.key === active)?.label;
  const currentSection = getCurrentSection(props);
  const nav = {
    active,
    currentPath,
    currentSection,
    sectionCounts: props.sectionCounts,
  };
  const trail = breadcrumbs ?? [
    { name: "Workspace", path: DASHBOARD_PATH },
    { name: title ?? "Page not found", path: currentPath },
  ];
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
        <div className="drawer-theme">
          <ThemeToggle />
        </div>
        <Navigation {...nav} />
      </dialog>
      <header
        data-path={currentPath}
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
            aria-haspopup="dialog"
            className="chrome-action open-drawer"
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
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                aria-expanded="true"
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
            <SearchTrigger />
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
