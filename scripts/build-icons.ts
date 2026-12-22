import { readFile } from "node:fs/promises";

import sharp from "sharp";

// Regenerate the browser and installed-app icons from the same vector mark.
const svg = await readFile("public/favicon.svg");
const render = (size: number) =>
  sharp(svg, { density: 600 }).resize(size, size);
const icons = [
  ["favicon-32x32", 32],
  ["icon-192", 192],
  ["icon-512", 512],
] as const;

async function tile(name: string, size: number, fraction: number) {
  // The lens sits to the upper left of its handle. Center the complete
  // silhouette, including the handle, inside the maskable safe circle.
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
await Promise.all([
  ...icons.map(([name, size]) =>
    render(size).png().toFile(`public/${name}.png`)
  ),
  tile("apple-touch-icon", 180, 0.78),
  tile("icon-maskable-512", 512, 0.64),
]);
