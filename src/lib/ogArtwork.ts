import { readFileSync } from "node:fs";

import sharp from "sharp";

import { categoryImage } from "../components/artifacts/catalog";

export const WIDTH = 1200;
export const HEIGHT = 630;

const tints = {
  home: "#ff8838",
  dashboard: "#9b82ff",
  artifacts: "#ff833b",
  registry: "#ad83ff",
  eventlogs: "#46acff",
  collections: "#ffbe39",
  converter: "#37dbb8",
} as const;
export type Artwork = keyof typeof tints;
export const accent = (art: Artwork) => tints[art];

type Layer = [
  name: string,
  centerX: number,
  centerY: number,
  size: number,
  angle?: number,
];

function layers(art: Artwork, category?: string): Layer[] {
  const image = category && categoryImage(category.toLowerCase());
  if (image) {
    return [
      [image, 930, 287, 326, -5],
      ["loupe", 1021, 396, 230, -7],
    ];
  }
  switch (art) {
    case "home": {
      return [
        ["registry", 1010, 192, 213, 11],
        ["artifacts", 901, 315, 330, -8],
        ["loupe", 1016, 412, 239, -9],
      ];
    }
    case "dashboard": {
      return [
        ["registry", 815, 224, 234, -10],
        ["eventlogs", 1010, 250, 254, 15],
        ["artifacts", 902, 395, 307, 2],
      ];
    }
    case "converter": {
      return [
        ["converter", 972, 269, 318, 12],
        ["terminal", 852, 405, 260, -14],
      ];
    }
    case "collections": {
      return [
        ["collections", 935, 275, 324, -4],
        ["artifacts", 1013, 405, 224, 14],
      ];
    }
    case "registry":
    case "eventlogs":
    case "artifacts": {
      return [
        [art, 906, 284, 335, -7],
        ["loupe", 1018, 407, 231, -6],
      ];
    }
    default: {
      return art satisfies never;
    }
  }
}

// Reuse the app's original SVGs. Rasterize each stack once, even when
// hundreds of records use the same category art.
async function layer([name, x, y, size, angle = 0]: Layer) {
  const path = name.startsWith("/")
    ? `public${name}`
    : `public/sources/${name}.svg`;
  const { data, info } = await sharp(readFileSync(path), { density: 600 })
    .resize(size)
    .rotate(angle, { background: "#0000" })
    .png()
    .toBuffer({ resolveWithObject: true });
  return {
    input: data,
    left: Math.round(x - info.width / 2),
    top: Math.round(y - info.height / 2),
  };
}

async function backdrop(art: Artwork, category?: string) {
  const color = accent(art);
  const scene =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <linearGradient id="card" x2=".28" y2="1">
        <stop stop-color="#202022"/><stop offset="1" stop-color="#141416"/>
      </linearGradient>
      <radialGradient id="bloom">
        <stop stop-color="${color}" stop-opacity=".38"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </radialGradient>
      <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="6" r="1.55" fill="${color}"/>
      </pattern>
      <linearGradient id="fade">
        <stop stop-color="white" stop-opacity="0"/><stop offset=".73" stop-color="white" stop-opacity=".48"/><stop offset="1" stop-color="white" stop-opacity=".19"/>
      </linearGradient>
      <mask id="field"><rect x="580" y="18" width="602" height="594" rx="40" fill="url(#fade)"/></mask>
      <clipPath id="frame"><rect x="18" y="18" width="1164" height="594" rx="40"/></clipPath>
    </defs>
    <rect width="1200" height="630" fill="#0c0c0e"/>
    <g clip-path="url(#frame)">
      <rect width="1200" height="630" fill="url(#card)"/>
      <ellipse cx="946" cy="333" rx="388" ry="388" fill="url(#bloom)"/>
      <rect width="1200" height="630" fill="url(#dots)" mask="url(#field)"/>
    </g>
    <rect x="18" y="18" width="1164" height="594" rx="40" stroke="#ffffff" stroke-opacity=".15" stroke-width="2" fill="none"/>
  </svg>`);
  const artLayers = await Promise.all(layers(art, category).map(layer));
  return sharp(scene)
    .composite([
      {
        input: await sharp("public/icon-192.png").resize(64).toBuffer(),
        left: 75,
        top: 72,
      },
      ...artLayers,
    ])
    .png()
    .toBuffer();
}

const cache = new Map<string, Promise<Buffer>>();
export function artwork(art: Artwork, category?: string) {
  const key = `${art}:${category ?? ""}`;
  let image = cache.get(key);
  if (!image) {
    image = backdrop(art, category);
    cache.set(key, image);
  }
  return image;
}
