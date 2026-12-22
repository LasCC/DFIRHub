import { readFile, writeFile } from "node:fs/promises";

import sharp from "sharp";

// The same vector supplies the app, social cards and README.
const svg = await readFile("public/favicon.svg");
const render = (size: number) =>
  sharp(svg, { density: 600 }).resize(size, size);
const icons = [
  ["favicon-32x32", 32],
  ["icon-192", 192],
  ["icon-512", 512],
] as const;

async function tile(name: string, size: number, fraction: number) {
  const input = await render(Math.round(size * fraction))
    .png()
    .toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 3, background: "#1c1c20" },
  })
    .composite([{ input, gravity: "center" }])
    .png()
    .toFile(`public/${name}.png`);
}

// Keep the banner self-contained when rendered as an image on GitHub.
async function updateBanner() {
  const file = "docs/dfirhub.svg";
  const banner = await readFile(file, "utf-8");
  const slot = /<!-- logo:start -->[\s\S]*?<!-- logo:end -->/u;
  if (!slot.test(banner)) {
    throw new Error(`Missing logo markers in ${file}`);
  }
  const mark = svg
    .toString()
    .trim()
    .replace("<svg ", '<svg x="84" y="134" width="138" height="138" ')
    .replaceAll('id="', 'id="mark-')
    .replaceAll('href="#', 'href="#mark-')
    .replaceAll("url(#", "url(#mark-")
    .replaceAll("\n", "\n  ");
  await writeFile(
    file,
    banner.replace(slot, `<!-- logo:start -->\n  ${mark}\n  <!-- logo:end -->`)
  );
}

await Promise.all([
  ...icons.map(([name, size]) =>
    render(size).png().toFile(`public/${name}.png`)
  ),
  tile("apple-touch-icon", 180, 0.78),
  // Keep the brim and both lenses inside the maskable safe circle.
  tile("icon-maskable-512", 512, 0.7),
  updateBanner(),
]);
