import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock3,
  Menu,
  PanelLeft,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage } from "@/lib/applicationIcons";
import { DASHBOARD_ITEM, NAV_ITEMS } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import { DASHBOARD_PATH, HOME_PATH } from "@/lib/routes";
import { GITHUB_URL } from "@/lib/site";
import type { getSiteCounts } from "@/lib/siteCounts";

import { useLibraryState } from "../reference/library";
import { Search } from "../search/Search";
import { GitHubMark } from "../ui/GitHubMark";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { NAV_ICONS } from "./navigationIcons";
import { ThemeToggle } from "./ThemeToggle";

import "./shell.css";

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

interface NavTextProps {
  label: string;
  count?: number;
  shortcut?: string;
}

/** The collapsed rail shows this text as a tooltip beside the icon. */
function NavText({ label, count, shortcut }: NavTextProps) {
  return (
    <span className="nav-text">
      <span>{label}</span>
      {count !== undefined && (
        <span className="nav-count">{count.toLocaleString("en-US")}</span>
      )}
      {shortcut && <kbd aria-hidden="true">G {shortcut.toUpperCase()}</kbd>}
    </span>
  );
}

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
    counts.totalTargets +
    counts.registryCount +
    counts.eventLogCount +
    counts.linuxCount +
    counts.containerCount +
    counts.kubernetesCount +
    counts.cloudCount;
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
      key: "linux",
      type: "Linux",
      label: "Linux artifacts",
      count: counts.linuxCount,
    },
    {
      key: "containers",
      type: "Container",
      label: "Containers",
      count: counts.containerCount,
    },
    {
      key: "kubernetes",
      type: "Kubernetes",
      label: "Kubernetes",
      count: counts.kubernetesCount,
    },
    {
      key: "cloud",
      type: "Cloud",
      label: "Cloud",
      count: counts.cloudCount,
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
        style={
          key === "dashboard"
            ? undefined
            : ({ "--tint": `var(--${key})` } as CSSProperties)
        }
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
        <NavText
          count={
            key === "artifacts"
              ? counts.totalTargets
              : breakdown.find((item) => item.key === key)?.count
          }
          label={label}
          shortcut={shortcut}
        />
      </a>
    );
  };
  return (
    <>
      <nav aria-label="Main navigation" className="rail-links fade-y">
        <h2>Workspace</h2>
        {navLink(DASHBOARD_ITEM)}
        <a
          aria-current={personal && view === "saved" ? "page" : undefined}
          aria-label="Saved"
          href={`${DASHBOARD_PATH}?view=saved`}
          onClick={onNavigate}
        >
          <Bookmark aria-hidden="true" className="nav-glyph" />
          <NavText count={bookmarks.length || undefined} label="Saved" />
        </a>
        <a
          aria-current={personal && view === "recent" ? "page" : undefined}
          aria-label="Recent"
          href={`${DASHBOARD_PATH}?view=recent`}
          onClick={onNavigate}
        >
          <Clock3 aria-hidden="true" className="nav-glyph" />
          <NavText label="Recent" />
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
              <strong>{total.toLocaleString("en-US")}</strong>
              references
              <ChevronUp aria-hidden="true" size={14} />
            </span>
            <span className="index-bar" aria-hidden="true">
              {breakdown.map(({ key, count }) => (
                <i
                  key={key}
                  style={{ flexGrow: count, backgroundColor: `var(--${key})` }}
                />
              ))}
            </span>
          </summary>
          <div className="index-types">
            {breakdown.map(({ key, count, type, label }) => (
              <a
                key={key}
                href={`${DASHBOARD_PATH}?type=${type}`}
                onClick={onNavigate}
              >
                <i style={{ backgroundColor: `var(--${key})` }} />
                {label}
                <span>{count.toLocaleString("en-US")}</span>
              </a>
            ))}
          </div>
        </details>
        <a
          className="rail-github"
          href={GITHUB_URL}
          rel="noopener noreferrer"
          target="_blank"
          aria-label="DFIRHub on GitHub (opens in new tab)"
        >
          <GitHubMark className="nav-glyph" />
          <NavText label="GitHub" />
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
    // The list scrolls on short windows. Start with the current tab in view.
    document
      .querySelector(".workspace-rail [aria-current]")
      ?.scrollIntoView({ block: "nearest" });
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
        <aside className="workspace-rail">
          <div className="rail-brand">
            <Brand />
          </div>
          <Navigation {...nav} />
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
                <button type="button" popoverTarget="landing-library">
                  Library <ChevronDown size={14} aria-hidden="true" />
                </button>
                <div popover="auto" id="landing-library">
                  {sources.map(({ key, href, label, shortcut }) => (
                    <a key={href} href={href}>
                      <img
                        alt=""
                        width="24"
                        height="24"
                        src={`/sources/${key}.svg`}
                      />
                      {label}
                      <kbd aria-hidden="true">G {shortcut.toUpperCase()}</kbd>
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
              <div className="workspace-crumb">
                <a href={DASHBOARD_PATH}>Workspace</a>
                <ChevronRight aria-hidden="true" size={14} />
                <span>{title ?? "Page not found"}</span>
              </div>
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
