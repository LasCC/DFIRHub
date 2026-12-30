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
]);

export const windowsToolByLinux = new Map(
  [...platformTools].flatMap(([slug, tool]) =>
    tool.linux.map((id) => [id, slug] as const)
  )
);
