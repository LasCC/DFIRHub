import type { LinuxArtifact } from "./types";

export const files: LinuxArtifact[] = [
  {
    slug: "ext4-timeline",
    name: "ext4 file timestamps",
    category: "Files and browsing",
    icon: "timeline",
    summary:
      "Compare content modification, metadata change, access and creation times.",
    format: "ext4 inode",
    paths: [
      ["/", "Resolve the path from the root of the relevant ext4 filesystem."],
      [
        "/etc/fstab",
        "Check expected mount points. Confirm the actual volume separately.",
      ],
    ],
    fields: [
      [
        "mtime and ctime",
        "mtime tracks data modification. ctime tracks inode changes.",
      ],
      [
        "atime and crtime",
        "Mount options affect access time. Birth time may be unavailable.",
      ],
      [
        "Device and inode",
        "Record both with the path. Hard links share an inode.",
      ],
    ],
    limit:
      "Inodes can be reused. A copied file can have different metadata from the original.",
    observation:
      "On all three lab distributions, debugfs returned a creation time for a file inside a new ext4 image.",
    offline: [
      "Inspect an inode in a partition image",
      "debugfs -R 'stat /report.txt' ./linux.ext4",
      "Replace the sample path and image. Use a partition copy with debugfs in its default read-only mode.",
    ],
    live: [
      "Read file metadata",
      "stat -c 'device=%d inode=%i access=%x modify=%y change=%z birth=%w' -- /etc/fstab",
      "Replace /etc/fstab with the file of interest. A dash means birth time is unavailable.",
    ],
    related: ["desktop-files", "linux-audit", "shell-history"],
    sources: [
      {
        label: "Kernel ext4 inode layout",
        url: "https://docs.kernel.org/filesystems/ext4/inodes.html",
      },
      {
        label: "debugfs stat",
        url: "https://manpages.debian.org/trixie/e2fsprogs/debugfs.8.en.html",
      },
      {
        label: "GNU stat fields",
        url: "https://manpages.debian.org/trixie/coreutils/stat.1.en.html",
      },
    ],
  },
  {
    slug: "chromium-history",
    name: "Chromium history and downloads",
    category: "Files and browsing",
    icon: "browsers",
    summary: "Match profile visits to download paths and recorded byte counts.",
    format: "SQLite",
    paths: [
      [
        "~/.config/chromium/<profile>/History",
        "Check Default and numbered profiles.",
      ],
      [
        "~/.config/google-chrome/<profile>/History",
        "Chrome’s default user data location.",
      ],
      [
        "~/snap/chromium/common/chromium/<profile>/History",
        "Possible Snap layout. Check the active profile directory.",
      ],
    ],
    fields: [
      [
        "visits and urls",
        "Join visits.url to urls.id. Convert Chromium microseconds since 1601 to UTC.",
      ],
      [
        "downloads",
        "Compare target_path, received_bytes and state. Check downloads_url_chains for redirects.",
      ],
    ],
    limit:
      "A download row does not establish execution. Preserve the database and matching journal or WAL files.",
    observation:
      "On Debian 13, Chromium recorded a local visit and the 17-byte download in separate tables.",
    offline: [
      "Read visits and download targets",
      "sqlite3 -readonly ./History \"SELECT datetime(v.visit_time/1000000-11644473600,'unixepoch'), u.url FROM visits v JOIN urls u ON u.id=v.url ORDER BY v.visit_time DESC LIMIT 10;\nSELECT target_path,received_bytes,state FROM downloads ORDER BY start_time DESC LIMIT 10;\"",
      "Use a consistent working copy. These UTC times omit fractional seconds.",
    ],
    live: [
      "Locate profile databases",
      'find "${XDG_CONFIG_HOME:-$HOME/.config}" -maxdepth 4 -name History -type f -print',
      "Check custom user data directories and sandboxed installations separately.",
    ],
    related: ["firefox-history", "desktop-files", "ext4-timeline"],
    sources: [
      {
        label: "Profile directories",
        url: "https://chromium.googlesource.com/chromium/src/+/main/docs/user_data_dir.md",
      },
      {
        label: "Chromium visits",
        url: "https://raw.githubusercontent.com/chromium/chromium/main/components/history/core/browser/visit_database.cc",
      },
      {
        label: "Download columns",
        url: "https://raw.githubusercontent.com/chromium/chromium/main/components/history/core/browser/download_database.cc",
      },
      {
        label: "Chromium time origin",
        url: "https://chromium.googlesource.com/chromium/src/+/main/base/time/time.h",
      },
      { label: "SQLite WAL files", url: "https://www.sqlite.org/wal.html" },
    ],
  },
  {
    slug: "firefox-history",
    name: "Firefox history and downloads",
    category: "Files and browsing",
    icon: "browsers",
    summary:
      "Read the visit timeline and identify download transitions for a profile.",
    format: "SQLite",
    paths: [
      [
        "~/.config/mozilla/firefox/<profile>/places.sqlite",
        "Check XDG_CONFIG_HOME if set. Use profiles.ini to locate the profile.",
      ],
      [
        "~/.mozilla/firefox/<profile>/places.sqlite",
        "Existing profiles can keep this older location.",
      ],
      [
        "~/snap/firefox/common/.mozilla/firefox/<profile>/places.sqlite",
        "Common Ubuntu Snap layout.",
      ],
      [
        "~/.var/app/org.mozilla.firefox/.mozilla/firefox/<profile>/places.sqlite",
        "Check Flatpak profile storage.",
      ],
    ],
    fields: [
      [
        "moz_historyvisits",
        "Join place_id to moz_places.id. visit_date is in microseconds since the Unix epoch.",
      ],
      [
        "visit_type",
        "Type 7 marks a download transition. Compare the URL with the file on disk.",
      ],
    ],
    limit:
      "URLs may survive through bookmarks or sync. Preserve matching SQLite sidecars before analysis.",
    observation:
      "On Debian 13, Firefox ESR used ~/.config/mozilla/firefox/ and recorded the visit as type 1 and the download as type 7.",
    offline: [
      "Read recent visits",
      "sqlite3 -readonly ./places.sqlite \"SELECT datetime(v.visit_date/1000000,'unixepoch'),v.visit_type,p.url FROM moz_historyvisits v JOIN moz_places p ON p.id=v.place_id ORDER BY v.visit_date DESC LIMIT 20;\"",
      "Read a consistent working copy. Times display in UTC to the second.",
    ],
    live: [
      "Find standard profile databases",
      'for root in "${XDG_CONFIG_HOME:-$HOME/.config}/mozilla/firefox" "$HOME/.mozilla/firefox"; do\n  if [ -d "$root" ]; then find "$root" -name places.sqlite -type f -print; fi\ndone',
      "Check the Snap and Flatpak paths separately.",
    ],
    related: ["chromium-history", "desktop-files", "ext4-timeline"],
    sources: [
      {
        label: "Mozilla profile contents",
        url: "https://support.mozilla.org/en-US/kb/profiles-where-firefox-stores-user-data",
      },
      {
        label: "Firefox profile directory selection",
        url: "https://raw.githubusercontent.com/mozilla-firefox/firefox/main/toolkit/xre/nsXREDirProvider.cpp",
      },
      {
        label: "Places database schema",
        url: "https://raw.githubusercontent.com/mozilla-firefox/firefox/main/toolkit/components/places/nsPlacesTables.h",
      },
      {
        label: "Transition types",
        url: "https://searchfox.org/firefox-main/source/toolkit/components/places/nsINavHistoryService.idl",
      },
      {
        label: "Mozilla time units",
        url: "https://firefox-source-docs.mozilla.org/nspr/reference/prtime.html",
      },
      { label: "SQLite WAL files", url: "https://www.sqlite.org/wal.html" },
    ],
  },
  {
    slug: "desktop-files",
    name: "Recent files and trash",
    category: "Files and browsing",
    icon: "recycle",
    summary:
      "Connect an application’s recent-file reference with a trashed file’s original path.",
    format: "XBEL and trashinfo",
    paths: [
      [
        "~/.local/share/recently-used.xbel",
        "GTK recent items under the default data directory.",
      ],
      [
        "~/.local/share/Trash/info/*.trashinfo",
        "Original path and local deletion time.",
      ],
      [
        "~/.local/share/Trash/files/",
        "Trashed content. Check per-volume trash as well.",
      ],
    ],
    fields: [
      [
        "href and application",
        "Decode file URIs and check which application registered the item.",
      ],
      [
        "Path and DeletionDate",
        "Decode escaped paths. Interpret the time using the host’s local zone.",
      ],
    ],
    limit:
      "Recent items do not prove that a person read a file. Direct removal can bypass trash.",
    observation:
      "GIO preserved the test file’s original path and local deletion time. GLib wrote the matching URI to XBEL.",
    offline: [
      "Read a copied trash record",
      "cat -- ./report.txt.trashinfo",
      "Replace the example with the matching info file. Compare it with the corresponding content.",
    ],
    live: [
      "List local trash metadata",
      "find \"${XDG_DATA_HOME:-$HOME/.local/share}/Trash/info\" -name '*.trashinfo' -type f -print",
      "Also check .Trash and .Trash-UID at the volume root.",
    ],
    related: ["ext4-timeline", "chromium-history", "firefox-history"],
    sources: [
      {
        label: "Desktop Trash specification",
        url: "https://specifications.freedesktop.org/trash/latest/",
      },
      {
        label: "GTK recent items",
        url: "https://docs.gtk.org/gtk3/class.RecentManager.html",
      },
      {
        label: "GTK XBEL implementation",
        url: "https://github.com/GNOME/gtk/blob/main/gtk/gtkrecentmanager.c",
      },
    ],
  },
];
