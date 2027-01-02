import { aiTools } from "./aiTools";

// One Windows target can link to several Linux guides for the same product.
export const platformTools = new Map([
  ...aiTools,
  [
    "blooddesk",
    {
      name: "BloodDesk",
      linux: ["blooddesk", "blooddesk-sessions"],
      keywords:
        "BloodDeskService remote desktop remote access unattended pass_hash cloudflared.tmp identity.bin Downloads\\BloodDesk .part bdk_lang SoftwareSASGeneration blooddesk-windows-x86_64.exe blooddesk-cli-windows-x86_64.exe",
    },
  ],
  [
    "kukuremote",
    {
      name: "KuKu Remote",
      linux: ["kuku-remote"],
      keywords:
        "RMM remote desktop remote access KuKuRemoteService KuKuRemoteAutostart kuku-remote kuku-remote-app.exe kuku-remote-lite.exe KuKu-Remote-Lite-windows-x64.exe KUKU_REMOTE_DATA_DIR kuku-portable.toml kuku-data session_connected auth_pin_failed trusted_controller_enrolled security_audit.jsonl mcp_audit.jsonl kuku-diag.log",
    },
  ],
]);

export const windowsToolByLinux = new Map(
  [...platformTools].flatMap(([slug, tool]) =>
    tool.linux.map((id) => [id, slug] as const)
  )
);
