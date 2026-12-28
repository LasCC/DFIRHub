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
import { useEffect, useState } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage } from "@/lib/applicationIcons";
import { DASHBOARD_ITEM, NAV_ITEMS } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import { DASHBOARD_PATH, HOME_PATH } from "@/lib/routes";
import { GITHUB_URL } from "@/lib/site";

import { useLibraryState } from "../reference/library";
import { Search } from "../search/Search";
import { GitHubMark } from "../ui/GitHubMark";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { NAV_ICONS } from "./navigationIcons";
import { ThemeToggle } from "./ThemeToggle";

import "./shell.css";

interface HeaderProps {
  currentPath: string;
  breadcrumbs?: { name: string; path: string; label?: string }[];
  collection: boolean;
}

function Brand() {
  return (
    <a aria-label="DFIRHub home" className="brand-link" href={HOME_PATH}>
      <img alt="" height="32" src="/favicon.svg" width="32" />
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

const sources = NAV_ITEMS.filter((item) => item.key !== "converter");
const converter = NAV_ITEMS.find((item) => item.key === "converter");

interface NavigationProps {
  currentPath: string;
  active: ReturnType<typeof section>;
  library: ReturnType<typeof useLibraryState>;
  onNavigate?: () => void;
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

function Navigation(props: NavigationProps) {
  const { active, currentPath, library, onNavigate } = props;
  const { recent, view } = library;
  const personal =
    active === "dashboard" && (view === "recent" || view === "saved");
  const previous = personal
    ? []
    : recent.filter(({ url }) => url !== currentPath).slice(0, 3);
  const navLink = ({ key, href, label }: typeof DASHBOARD_ITEM) => (
    <a
      aria-current={active === key ? "page" : undefined}
      aria-label={label}
      href={href}
      key={key}
      onClick={onNavigate}
      title={label}
    >
      <img
        alt=""
        className="nav-glyph"
        width="21"
        height="21"
        src={`/sources/${key}.svg`}
      />
      <span className="nav-text">{label}</span>
    </a>
  );
  return (
    <>
      <nav aria-label="Main navigation" className="rail-links fade-y">
        <h2 className="sr-only">Workspace</h2>
        <LibraryLinks {...props} />
        <h2>Library</h2>
        {sources.map(navLink)}
        <h2>Tools</h2>
        {converter && navLink({ ...converter, label: "Sigma converter" })}
        {previous.length > 0 && (
          <div className="rail-recent">
            <h2>Recently viewed</h2>
            {previous.map(({ kind, url, title }) => (
              <a key={url} href={url} title={title} onClick={onNavigate}>
                <img
                  alt=""
                  src={referenceImage(url, RESULT_KINDS[kind].nav)}
                  width="16"
                  height="16"
                />
                <span>{title}</span>
              </a>
            ))}
          </div>
        )}
      </nav>
      <div className="rail-base">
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
    </>
  );
}

function Drawer(props: NavigationProps & { onNavigate: () => void }) {
  const dialog = useModalDialog(props.onNavigate);
  useEffect(() => {
    const wide = matchMedia("(min-width: 1000px)");
    const close = () => {
      if (wide.matches) {
        dialog.current?.close();
      }
    };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [dialog]);
  return (
    <dialog
      aria-label="Navigation"
      className="nav-drawer scrollbar-thin"
      closedby="any"
      ref={dialog}
    >
      <div className="rail-brand">
        <Brand />
        <button
          aria-label="Close navigation menu"
          className="chrome-action"
          onClick={props.onNavigate}
          type="button"
        >
          <X size={18} />
        </button>
      </div>
      <div className="drawer-theme">
        <ThemeToggle />
      </div>
      <Navigation {...props} />
    </dialog>
  );
}

export function Header(props: HeaderProps) {
  const { currentPath, breadcrumbs } = props;
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(false);
  const library = useLibraryState();
  const landing = currentPath === HOME_PATH;
  const active = section(props);
  const title = NAV_ITEMS.find((item) => item.key === active)?.label;
  const nav = { active, currentPath, library };
  const trail = breadcrumbs ?? [
    { name: "Workspace", path: DASHBOARD_PATH },
    { name: title ?? "Page not found", path: currentPath },
  ];
  useEffect(() => {
    const update = () =>
      setCompact(document.documentElement.hasAttribute("data-rail"));
    update();
    // The list scrolls on short windows. Start with the current tab in view.
    document
      .querySelector(".workspace-rail [aria-current]")
      ?.scrollIntoView({ block: "nearest" });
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
            <Brand />
          </div>
          <Navigation {...nav} />
        </aside>
      )}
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
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={drawer}
            aria-haspopup="dialog"
            className="chrome-action open-drawer"
            onClick={() => setDrawer(true)}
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
                  {sources.map(({ key, href, label }) => (
                    <a key={href} href={href}>
                      <img
                        alt=""
                        width="24"
                        height="24"
                        src={`/sources/${key}.svg`}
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
      {drawer && <Drawer {...nav} onNavigate={() => setDrawer(false)} />}
    </>
  );
}
