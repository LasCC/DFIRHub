import { sourceImage } from "./applicationIcons";
import { getEventBySlug } from "./eventlogs";
import { evidence } from "./evidence";
import { frameworks } from "./frameworks";
import { getTargetBySlug } from "./kapefiles";
import { getRegistryArtifactBySlug } from "./registry";
import {
  AI_FRAMEWORK_PATH,
  ARTIFACTS_PATH,
  CLOUD_PATH,
  LINUX_INDEX_PATH,
  artifactPath,
  eventLogPath,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  REGISTRY_INDEX_PATH,
  registryPath,
} from "./routes";

type Source =
  | { framework: string }
  | { evidence: string; label?: string }
  | { artifact: string; label?: string }
  | { registry: string; label?: string }
  | { event: string; label: string };

interface Reference {
  href: string;
  name: string;
  source:
    | "ai-framework"
    | "artifacts"
    | "collections"
    | "eventlogs"
    | "registry"
    | "linux"
    | "containers"
    | "kubernetes"
    | "cloud";
}

interface Activity {
  topic: string;
  icon: string;
  question: string;
  note: string;
  sources: (Source & { clue: string })[];
}

interface Topic {
  id: string;
  title: string;
  icon: string;
  tint: string;
  secondaryTint: string;
  example?: string;
  catalog?: string;
  examples: Source[];
}

const TOPICS: Topic[] = [
  {
    id: "terminal",
    title: "Shell history",
    example: "~/.bash_history",
    icon: "/sources/terminal.svg",
    tint: "#42d5a5",
    secondaryTint: "#99e879",
    examples: [
      { evidence: "linux/shell-history", label: "Shell history" },
      { artifact: "powershellconsole", label: "PowerShell" },
      { artifact: "powershelltranscripts", label: "Transcripts" },
      { event: "powershell/4104", label: "Event 4104" },
    ],
  },
  {
    id: "cloud",
    title: "Cloud artifacts",
    example: "CloudTrail",
    icon: "/sources/cloud.svg",
    tint: "#ad8aff",
    secondaryTint: "#fa87ce",
    catalog: CLOUD_PATH,
    examples: [
      { evidence: "cloud/aws-cloudtrail", label: "CloudTrail" },
      { evidence: "cloud/entra-signins", label: "Entra sign-ins" },
      { evidence: "cloud/gcp-bigquery", label: "BigQuery" },
      { evidence: "cloud/aws-s3", label: "S3 access" },
    ],
  },
  {
    id: "windows",
    title: "Windows artifacts",
    example: "Amcache.hve",
    icon: "/categories/windows.svg",
    tint: "#409cff",
    secondaryTint: "#58dff6",
    catalog: ARTIFACTS_PATH,
    examples: [
      { artifact: "prefetch" },
      { artifact: "jumplists", label: "Jump Lists" },
      { artifact: "amcache" },
      { event: "security/4688", label: "Event 4688" },
    ],
  },
  {
    id: "featured",
    title: "Prefetch",
    icon: "/sources/artifacts.svg",
    tint: "#ff883e",
    secondaryTint: "#a58aff",
    examples: [
      { artifact: "prefetch" },
      { evidence: "linux/ssh-logins", label: "SSH logins" },
      { event: "security/4624", label: "Event 4624" },
      { registry: "userassist" },
    ],
  },
  {
    id: "ai-framework",
    title: "AI Framework",
    icon: sourceImage("ai-framework"),
    tint: "#ff524d",
    secondaryTint: "#ff9761",
    example: "CyberStrikeAI",
    catalog: AI_FRAMEWORK_PATH,
    examples: [
      { framework: "cyberstrikeai" },
      { framework: "pentagi" },
      { framework: "redamon" },
      { framework: "openhack" },
    ],
  },
  {
    id: "linux",
    title: "Linux artifacts",
    example: "/var/log/auth.log",
    icon: "/sources/linux.svg",
    tint: "#ffbb4a",
    secondaryTint: "#ff705a",
    catalog: LINUX_INDEX_PATH,
    examples: [
      { evidence: "linux/ssh-logins", label: "SSH logins" },
      { evidence: "linux/cron", label: "Cron" },
      { evidence: "linux/systemd-journal", label: "Journal" },
      { evidence: "linux/sudo", label: "sudo" },
    ],
  },
  {
    id: "containers",
    title: "Container artifacts",
    example: "Docker events",
    icon: "/sources/containers.svg",
    tint: "#38daba",
    secondaryTint: "#559fff",
    catalog: CONTAINERS_PATH,
    examples: [
      { evidence: "containers/docker-events" },
      { evidence: "containers/docker-mounts", label: "Mounts" },
      { evidence: "containers/docker-diff", label: "File changes" },
      { evidence: "containers/image-identity" },
    ],
  },
  {
    id: "kubernetes",
    title: "Kubernetes artifacts",
    example: "auditID",
    icon: "/sources/kubernetes.svg",
    tint: "#738eff",
    secondaryTint: "#bb85ff",
    catalog: KUBERNETES_PATH,
    examples: [
      { evidence: "kubernetes/api-audit" },
      { evidence: "kubernetes/pod-status" },
      { evidence: "kubernetes/owner-chain", label: "Owners" },
      { evidence: "kubernetes/cri-logs", label: "CRI logs" },
    ],
  },
  {
    id: "registry",
    title: "Windows registry",
    example: "UserAssist",
    icon: "/sources/registry.svg",
    tint: "#b077fe",
    secondaryTint: "#749aff",
    catalog: REGISTRY_INDEX_PATH,
    examples: [
      { registry: "userassist" },
      { registry: "recentdocs", label: "RecentDocs" },
      { registry: "appcompatcache", label: "AppCompatCache" },
      { registry: "background-activity-moderator-bam", label: "BAM" },
    ],
  },
];

const ACTIVITIES: Activity[] = [
  {
    topic: "Execution",
    icon: "program-execution",
    question: "Did this program run?",
    note: "Check Prefetch for run times. Use UserAssist and Background Activity Moderator (BAM) to identify the account. Amcache alone can’t prove the program ran.",
    sources: [
      { artifact: "prefetch", clue: "Run count and recent run times" },
      { registry: "userassist", clue: "Launches from Explorer" },
      {
        registry: "background-activity-moderator-bam",
        label: "BAM",
        clue: "Last run by user account",
      },
      { artifact: "amcache", clue: "File path, hash and publisher" },
      { registry: "appcompatcache", clue: "File path and modification time" },
    ],
  },
  {
    topic: "File access",
    icon: "history",
    question: "Which files did the user open?",
    note: "Compare paths and timestamps in Jump Lists and shortcuts. A filename in a registry entry can help you find the original file.",
    sources: [
      {
        artifact: "jumplists",
        label: "Jump Lists",
        clue: "Recent files by application",
      },
      {
        artifact: "lnkfilesandjumplists",
        label: "Shortcuts and Jump Lists",
        clue: "Target paths and timestamps",
      },
      { registry: "recentdocs", clue: "Recent filenames by extension" },
      { registry: "opensavemru", clue: "Open and Save dialog history" },
      {
        artifact: "recyclebin",
        label: "Recycle Bin",
        clue: "Original paths of deleted files",
      },
    ],
  },
  {
    topic: "Logons",
    icon: "user-accounts",
    question: "Who logged on, and from where?",
    note: "Compare successful and failed logons in the Security log. For a remote desktop session, look for the same account and source address in the RDP logs.",
    sources: [
      {
        event: "security/4624",
        label: "Security 4624",
        clue: "Successful logon",
      },
      {
        event: "security/4625",
        label: "Security 4625",
        clue: "Failed logon and reason",
      },
      {
        event: "terminalservices-remoteconnectionmanager/1149",
        label: "RDP 1149",
        clue: "Remote account and source address",
      },
      {
        artifact: "eventlogs",
        label: "Windows event logs",
        clue: "Log files to collect",
      },
      {
        artifact: "eventlogs-rdp",
        label: "Remote Desktop logs",
        clue: "RDP session history",
      },
    ],
  },
  {
    topic: "Linux access",
    icon: "terminal",
    question: "Who signed in over SSH?",
    note: "Match an accepted SSH login to a session on the same host. Compare the recorded key fingerprint with the account’s authorized keys, then check for sudo activity.",
    sources: [
      { evidence: "linux/ssh-logins", clue: "Account, peer and result" },
      { evidence: "linux/authorized-keys", clue: "Permitted key fingerprints" },
      { evidence: "linux/login-records", clue: "Session and terminal history" },
      { evidence: "linux/wtmpdb", clue: "SQLite login history" },
      { evidence: "linux/sudo", clue: "Changes of identity" },
    ],
  },
  {
    topic: "Web requests",
    icon: "logs",
    question: "What happened after a burst of web requests?",
    note: "Check the proxy’s timestamps and follow request IDs into the application. Compare Tomcat records with database activity and Linux Audit. A fast sequence alone can’t identify an AI tool or prove that a command ran.",
    sources: [
      {
        evidence: "linux/web-request-bursts",
        clue: "Volume by client and second",
      },
      {
        evidence: "linux/request-ids",
        label: "Request IDs",
        clue: "Proxy, API and SQL records",
      },
      { evidence: "linux/tomcat-access", clue: "Requests that reached Tomcat" },
      {
        evidence: "linux/mysql-general-log",
        clue: "Statements the server received",
      },
      { evidence: "linux/linux-audit", clue: "Process and syscall outcomes" },
    ],
  },
  {
    topic: "Pod restarts",
    icon: "server",
    question: "Why did a container restart?",
    note: "Start with the pod UID and the last exit code. Compare the previous container’s output with Events and the kubelet journal on the same node.",
    sources: [
      {
        evidence: "kubernetes/pod-status",
        clue: "Last termination and restart count",
      },
      {
        evidence: "containers/cri-inventory",
        clue: "Container IDs and attempts",
      },
      { evidence: "kubernetes/cri-logs", clue: "Previous stdout and stderr" },
      {
        evidence: "kubernetes/kube-events",
        clue: "Warnings and repeated failures",
      },
      {
        evidence: "kubernetes/kubelet-journal",
        clue: "Node activity at the same time",
      },
    ],
  },
  {
    topic: "Pod access",
    icon: "security",
    question: "Who opened a session in a pod?",
    note: "Find the API request and check its outcome. Match the pod UID and the container attempt before checking the node. A service account may be shared, and a connected stream doesn’t tell you what someone typed.",
    sources: [
      {
        evidence: "kubernetes/api-audit",
        clue: "Caller, request ID and stage",
      },
      {
        evidence: "kubernetes/pod-streams",
        label: "Pod streams",
        clue: "Exec and attach requests",
      },
      {
        evidence: "kubernetes/pod-identity",
        label: "Pod identity",
        clue: "Service account and token sources",
      },
      {
        evidence: "containers/cri-inventory",
        label: "Runtime inventory",
        clue: "Container IDs and attempts",
      },
      { evidence: "kubernetes/kubelet-journal", clue: "Activity on the node" },
    ],
  },
  {
    topic: "Cloud storage",
    icon: "cloud-storage",
    question: "Who accessed a cloud file?",
    note: "Check that read requests were logged at the time. Compare the identity, object and response. A successful request alone can’t prove a full download.",
    sources: [
      {
        evidence: "cloud/aws-s3",
        label: "Amazon S3",
        clue: "GetObject requests and key IDs",
      },
      {
        evidence: "cloud/azure-blob",
        label: "Azure Blob",
        clue: "Requester, status and response size",
      },
      {
        evidence: "cloud/gcp-storage",
        label: "Google Cloud Storage",
        clue: "Data Access events and principals",
      },
      {
        evidence: "cloud/workspace-activity",
        label: "Google Drive",
        clue: "File activity in Workspace reports",
      },
      {
        evidence: "cloud/m365-audit",
        label: "Microsoft 365",
        clue: "SharePoint and OneDrive operations",
      },
    ],
  },
  {
    topic: "Remote access",
    icon: "remote-access",
    question: "Did someone use remote access software?",
    note: "Check the application's own logs for the start and end of a session. A connection request on its own doesn't tell you whether anyone accepted it.",
    sources: [
      { artifact: "anydesk", clue: "Accepted and rejected requests" },
      { artifact: "screenconnect", clue: "Client events and server sessions" },
      {
        artifact: "teamviewerlogs",
        label: "TeamViewer",
        clue: "Connection times and partner IDs",
      },
      { artifact: "rustdesk", clue: "User and service logs" },
      { artifact: "splashtop", clue: "Server and gateway logs" },
    ],
  },
  {
    topic: "Browsing",
    icon: "browsers",
    question: "What did the user browse?",
    note: "Check each browser profile separately. Compare the visit and download times with cached files from the same period.",
    sources: [
      { artifact: "chrome", clue: "Browsing history and downloads" },
      {
        artifact: "edgechromium",
        label: "Microsoft Edge",
        clue: "History in Chromium profiles",
      },
      { artifact: "firefox", clue: "Visits and downloads in places.sqlite" },
      {
        artifact: "edge",
        label: "Edge Legacy",
        clue: "Original Edge app data",
      },
      { registry: "typedurls", clue: "Addresses typed in Internet Explorer" },
    ],
  },
  {
    topic: "USB devices",
    icon: "devices",
    question: "Which USB devices were connected?",
    note: "Match device identifiers with connection events. Check MountPoints2 in the user's registry hive for volumes associated with that profile.",
    sources: [
      { registry: "usb", clue: "Vendor and product IDs" },
      { registry: "usbstor", clue: "Storage device identifiers" },
      { registry: "mountpoints2", clue: "Volumes associated with a user" },
      {
        event: "partition-diagnostic/1006",
        label: "Partition 1006",
        clue: "Disk connection details",
      },
      {
        artifact: "usbdeviceslogs",
        label: "USB device logs",
        clue: "Device installation history",
      },
    ],
  },
  {
    topic: "Network",
    icon: "network",
    question: "Which programs used the network?",
    note: "Start with SRUM to compare traffic by application. If connection logging was enabled, check the event logs for destination addresses and ports.",
    sources: [
      { artifact: "srum", clue: "Bytes sent and received per app" },
      {
        event: "sysmon/3",
        label: "Sysmon 3",
        clue: "Process, addresses and ports",
      },
      {
        event: "sysmon/22",
        label: "Sysmon 22",
        clue: "DNS queries by process",
      },
      {
        event: "security/5156",
        label: "Security 5156",
        clue: "Connections Windows allowed",
      },
      {
        event: "security/5157",
        label: "Security 5157",
        clue: "Connections Windows blocked",
      },
    ],
  },
  {
    topic: "Startup",
    icon: "autoruns",
    question: "What starts automatically?",
    note: "Check Run keys, services and scheduled tasks. Compare the configured commands with the events that recorded when a task or service was created.",
    sources: [
      {
        registry: "run-ntuser",
        label: "User Run key",
        clue: "Programs for one account",
      },
      {
        registry: "run-system",
        label: "Machine Run key",
        clue: "Programs for all users",
      },
      {
        artifact: "scheduledtasks",
        label: "Scheduled tasks",
        clue: "Commands and triggers",
      },
      {
        event: "security/4698",
        label: "Security 4698",
        clue: "Scheduled task created",
      },
      { event: "system/7045", label: "System 7045", clue: "Service installed" },
    ],
  },
];

function resolve(source: Source): Reference | undefined {
  if ("framework" in source) {
    const profile = frameworks.find((item) => item.slug === source.framework);
    return (
      profile && {
        href: profile.href,
        source: "ai-framework",
        name: profile.name,
      }
    );
  }
  if ("evidence" in source) {
    const artifact = evidence.find(
      ({ href }) => href === `/${source.evidence}`
    );
    return (
      artifact && {
        href: artifact.href,
        source: artifact.catalog.id,
        name: source.label ?? artifact.name,
      }
    );
  }
  if ("artifact" in source) {
    const target = getTargetBySlug(source.artifact);
    return (
      target && {
        href: artifactPath(target.slug),
        source: target.isCompound ? "collections" : "artifacts",
        name: source.label ?? target.name,
      }
    );
  }
  if ("registry" in source) {
    const artifact = getRegistryArtifactBySlug(source.registry);
    return (
      artifact && {
        href: registryPath(artifact.slug),
        source: "registry",
        name: source.label ?? artifact.name,
      }
    );
  }
  const event = getEventBySlug(source.event);
  return (
    event && {
      href: eventLogPath(event.slug),
      source: "eventlogs",
      name: source.label,
    }
  );
}

export function getFeaturedTopics() {
  return TOPICS.map(({ examples, catalog, ...topic }) => {
    const links = examples.map((source) => {
      const link = resolve(source);
      if (!link) {
        throw new Error(
          `Missing ${topic.title} example: ${JSON.stringify(source)}`
        );
      }
      return link;
    });
    return { ...topic, links, href: catalog ?? links[0].href };
  });
}

export function getActivities() {
  return ACTIVITIES.map(({ sources, ...activity }) => ({
    ...activity,
    links: sources.flatMap((source) => {
      const link = resolve(source);
      return link ? [{ ...link, clue: source.clue }] : [];
    }),
  })).filter((row) => row.links.length > 0);
}

export function getHomepageData() {
  return { topics: getFeaturedTopics(), questions: getActivities() };
}
