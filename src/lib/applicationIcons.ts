// PNGs in public/apps come from publishers' favicons, brand kits and App Store
// listings. Source URLs are recorded here so updating an icon is reproducible.
const applications = new Set([
  "1password", // https://1password.com/favicon/apple-touch-icon-v2.png
  "anydesk", // https://cdn.document360.io/b94c9ac2-20ec-4c7e-b325-135b0ed113f9/Images/Documentation/1x1%201.png (support.anydesk.com)
  "bravebrowser", // https://brave.com/static-assets/images/cropped-brave_appicon_release-192x192.png
  "chatgpt", // https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/favicon-180x180.9e0103ce69.png
  "chrome", // https://www.google.com/chrome/static/images/favicons/android-icon-192x192.png
  "claudedesktop", // https://claude.com/icon.svg
  "cursor", // https://cursor.com/marketing-static/icon-192x192-light.png
  "discord", // https://discord.com/branding (Discord-Symbol-Blurple.svg)
  "edgechromium", // https://support.microsoft.com/en-us/edge/media/2026-hub/ic-fluent-edge-48-color.svg
  "firefox", // https://www.firefox.com/media/img/favicons/firefox/browser/favicon-196x196.59e3822720be.png
  "notion", // https://www.notion.com/front-static/shared/logos/block-sticker-v3.svg
  "opera", // https://cdn-production-opera-website.operacdn.com/staticfiles/assets/images/favicon/opera/android-chrome-256x256.0b7ebdef4384.png
  "protonvpn", // https://protonvpn.com/favicons/android-chrome-192x192.png
  "qqbrowser", // https://apps.apple.com/cn/app/id370139302
  "screenconnect", // https://www.screenconnect.com/siteassets/media/logos/screenconnect-icon-96x96.png
  "signal", // https://signal.org/brand/bundles/Signal%20Logo.zip (Signal-Logo-Ultramarine.svg)
  "slack", // https://a.slack-edge.com/80588/marketing/img/meta/slack_hash_256.png
  "steam", // https://store.steampowered.com/favicon.ico
  "teamviewerlogs", // https://www.teamviewer.com/assets/favicon.png
  "telegram", // https://telegram.org/img/website_icon.svg?4
  "ucbrowser", // https://apps.apple.com/us/app/uc-browser/id1048518592
  "visualstudiocode", // https://code.visualstudio.com/assets/favicon.ico
  "vivaldi", // https://vivaldi.com/wp-content/uploads/cropped-favicon-192x192.png
  "whatsapp", // https://static.whatsapp.net/rsrc.php/y1/r/FJbTMJqMap7.svg
]);

export function applicationIcon(slug: string): string | undefined {
  return applications.has(slug) ? `/apps/${slug}.png` : undefined;
}

export function referenceImage(href: string, source: string): string {
  const app = href.startsWith("/artifact/")
    ? applicationIcon(href.slice("/artifact/".length))
    : undefined;
  return app ?? `/sources/${source}.svg`;
}
