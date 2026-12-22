import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  Clock3,
  Database,
  Keyboard,
  Menu,
  PanelLeft,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage } from "@/lib/applicationIcons";
import { DASHBOARD_ITEM, NAV_ITEMS } from "@/lib/navigation";
import { DASHBOARD_PATH, HOME_PATH } from "@/lib/routes";
import { GITHUB_URL } from "@/lib/site";
import type { getSiteCounts } from "@/lib/siteCounts";

import { Search } from "../search/Search";
import { RESULT_KINDS } from "../search/searchResult";
import { NAV_ICONS } from "./navigationIcons";
import { useLibraryState } from "./referenceActions";
import { ThemeToggle } from "./ThemeToggle";

import "./shell.css";

const GitHubMark = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={className}
    fill="currentColor"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
  </svg>
);

interface HeaderProps {
  currentPath: string;
  counts: ReturnType<typeof getSiteCounts>;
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
  active: ReturnType<typeof section>;
  counts: HeaderProps["counts"];
  library: ReturnType<typeof useLibraryState>;
  onNavigate?: () => void;
}

function Navigation({ active, counts, library, onNavigate }: NavigationProps) {
  const { bookmarks, recent, view } = library;
  const personal =
    active === "dashboard" && (view === "recent" || view === "saved");
  const total =
    counts.totalTargets + counts.registryCount + counts.eventLogCount;
  const breakdown = [
    {
      key: "artifacts",
      type: "Artifact",
      label: "Individual targets",
      count: counts.totalTargets - counts.collectionCount,
    },
    {
      key: "registry",
      type: "Registry",
      label: "Registry",
      count: counts.registryCount,
    },
    {
      key: "eventlogs",
      type: "EventLog",
      label: "Event logs",
      count: counts.eventLogCount,
    },
    {
      key: "collections",
      type: "Collection",
      label: "Collections",
      count: counts.collectionCount,
    },
  ];
  const navLink = ({ key, href, label, shortcut }: typeof DASHBOARD_ITEM) => {
    const Icon = NAV_ICONS[key];
    return (
      <a
        aria-current={!personal && active === key ? "page" : undefined}
        aria-label={label}
        href={href}
        key={key}
        onClick={onNavigate}
        title={`${label} (G ${shortcut.toUpperCase()})`}
      >
        {key === "dashboard" || key === "home" ? (
          <Icon aria-hidden="true" className="nav-glyph" />
        ) : (
          <img
            alt=""
            width="21"
            height="21"
            className="nav-glyph"
            src={`/sources/${key}.svg`}
          />
        )}
        <span>{label}</span>
        <kbd aria-hidden="true">G {shortcut.toUpperCase()}</kbd>
      </a>
    );
  };
  return (
    <>
      <nav aria-label="Main navigation" className="rail-links">
        <h2>Workspace</h2>
        {navLink(DASHBOARD_ITEM)}
        <a
          aria-current={personal && view === "saved" ? "page" : undefined}
          aria-label="Saved"
          href={`${DASHBOARD_PATH}?view=saved`}
          title="Saved references"
          onClick={onNavigate}
        >
          <Bookmark aria-hidden="true" className="nav-glyph" />
          <span>Saved</span>
          {bookmarks.length > 0 && (
            <span className="nav-count">{bookmarks.length}</span>
          )}
        </a>
        <a
          aria-current={personal && view === "recent" ? "page" : undefined}
          aria-label="Recent"
          href={`${DASHBOARD_PATH}?view=recent`}
          title="Recent references"
          onClick={onNavigate}
        >
          <Clock3 aria-hidden="true" className="nav-glyph" />
          <span>Recent</span>
        </a>
        <h2>Reference</h2>
        {sources.map(navLink)}
        <h2>Tools</h2>
        {converter && navLink({ ...converter, label: "Sigma converter" })}
        {recent.length > 0 && (
          <div className="rail-recent">
            <h2>Recently viewed</h2>
            {recent.slice(0, 3).map(({ kind, url, title }) => (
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
        <details className="index-size">
          <summary>
            <span>
              <Database aria-hidden="true" size={15} />
              Reference index
              <ChevronRight aria-hidden="true" size={14} />
            </span>
            <span className="index-bar" aria-hidden="true">
              {breakdown.map(({ key, count }) => (
                <i
                  key={key}
                  style={{ flex: count, backgroundColor: `var(--${key})` }}
                />
              ))}
            </span>
            <span>{total.toLocaleString("en-US")} references</span>
          </summary>
          {breakdown.map(({ key, count, type, label }) => (
            <a
              key={key}
              href={`${DASHBOARD_PATH}?type=${type}`}
              onClick={onNavigate}
            >
              <i style={{ backgroundColor: `var(--${key})` }} />
              {label}
              <span>{count}</span>
            </a>
          ))}
        </details>
        <a
          href={GITHUB_URL}
          rel="noopener noreferrer"
          target="_blank"
          title="DFIRHub on GitHub (opens in new tab)"
          aria-label="DFIRHub on GitHub (opens in new tab)"
        >
          <GitHubMark className="nav-glyph" />
          <span>GitHub</span>
          <ArrowUpRight aria-hidden="true" size={15} />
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
  const { currentPath, counts } = props;
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(false);
  const library = useLibraryState();
  const landing = currentPath === HOME_PATH;
  const active = section(props);
  const workspaceTitle =
    library.view === "recent"
      ? "Recent"
      : library.view === "saved"
        ? "Saved"
        : "Dashboard";
  const title =
    active === "dashboard"
      ? workspaceTitle
      : NAV_ITEMS.find((item) => item.key === active)?.label;
  const nav = { active, counts, library };
  useEffect(() => {
    const update = () =>
      setCompact(document.documentElement.hasAttribute("data-rail"));
    update();
    document.addEventListener("astro:page-load", update);
    return () => document.removeEventListener("astro:page-load", update);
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
        <aside className="workspace-rail scrollbar-thin">
          <div className="rail-brand">
            <Brand />
          </div>
          <div className="rail-scroll scrollbar-thin">
            <Navigation {...nav} />
          </div>
        </aside>
      )}
      <header className={landing ? "landing-bar" : "workspace-bar"}>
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
                {NAV_ITEMS.map(({ href, label }) => (
                  <a key={href} href={href}>
                    {label}
                  </a>
                ))}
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
              <div className="workspace-crumb">
                <a href={DASHBOARD_PATH}>Workspace</a>
                <ChevronRight aria-hidden="true" size={14} />
                <span>{title ?? "Page not found"}</span>
              </div>
            </>
          )}
          <div className="bar-tools">
            <Search currentPath={currentPath} />
            {!landing && (
              <button
                type="button"
                className="chrome-action shortcut-action"
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
                onClick={() =>
                  document.dispatchEvent(new Event("dfirhub:shortcuts"))
                }
              >
                <Keyboard size={18} />
                <span>Shortcuts</span>
              </button>
            )}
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
