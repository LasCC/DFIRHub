import { readFileSync } from "node:fs";

import sharp from "sharp";

import { referenceIcon, sourceImage } from "./applicationIcons";
import { categoryImage } from "./categoryArtwork";

export const WIDTH = 1200;
export const HEIGHT = 630;

const tints = {
  home: "#ff8838",
  dashboard: "#9b82ff",
  artifacts: "#ff833b",
  registry: "#ad83ff",
  eventlogs: "#46acff",
  linux: "#ff916f",
  containers: "#38daba",
  kubernetes: "#738eff",
  cloud: "#ad8aff",
  "ai-framework": "#ff5147",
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

export interface ArtworkDetail {
  category?: string;
  href?: string;
}

function layers(art: Artwork, category?: string, icon?: string): Layer[] {
  if (icon?.startsWith("/apps/")) {
    return [
      [icon, 916, 290, 309, -7],
      ["loupe", 1042, 418, 213, -8],
    ];
  }
  const image = icon ?? (category && categoryImage(category));
  if (image) {
    return [
      [image, 930, 287, 326, -5],
      ["loupe", 1021, 396, 230, -7],
    ];
  }
  switch (art) {
    case "home": {
      return [
        ["linux", 1010, 192, 213, 11],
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
    case "linux":
    case "containers":
    case "kubernetes":
    case "cloud":
    case "ai-framework":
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

// Render the local vendor mark at a modest size inside the same light
// tile the artifact page uses. The lens sits clear of the center.
function applicationTile(path: string) {
  const png = readFileSync(path).toString("base64");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300" height="300" viewBox="0 0 300 300">
    <defs>
      <linearGradient id="face" x1="0" x2=".35" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#ece7e6"/>
      </linearGradient>
      <linearGradient id="edge">
        <stop stop-color="#ffefe2"/><stop offset=".18" stop-color="#ae9184"/>
        <stop offset=".68" stop-color="#e2ccc4"/><stop offset="1" stop-color="#b49787"/>
      </linearGradient>
      <clipPath id="icon"><rect x="60" y="52" width="180" height="180" rx="38"/></clipPath>
    </defs>
    <rect x="15" y="23" width="270" height="270" rx="72" fill="url(#edge)"/>
    <rect x="15" y="7" width="270" height="270" rx="72" fill="url(#face)" stroke="#fff" stroke-width="4"/>
    <image clip-path="url(#icon)" x="60" y="52" width="180" height="180" xlink:href="data:image/png;base64,${png}"/>
  </svg>`);
}

// Reuse the app's original SVGs. Rasterize each stack once, even when
// hundreds of records use the same category art.
async function renderLayer([name, x, y, size, angle = 0]: Layer) {
  const path = name.startsWith("/")
    ? `public${name}`
    : `public${sourceImage(name)}`;
  const source = name.startsWith("/apps/")
    ? applicationTile(path)
    : readFileSync(path);
  const { data, info } = await sharp(source, { density: 600 })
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

const overlays = new Map<string, ReturnType<typeof renderLayer>>();
function layer(spec: Layer) {
  const key = JSON.stringify(spec);
  let result = overlays.get(key);
  if (!result) {
    result = renderLayer(spec);
    overlays.set(key, result);
  }
  return result;
}

let logo: Promise<Buffer> | undefined;
async function backdrop(art: Artwork, category?: string, icon?: string) {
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
  logo ??= sharp("public/icon-192.png").resize(64).toBuffer();
  const artLayers = await Promise.all(layers(art, category, icon).map(layer));
  return sharp(scene)
    .composite([
      {
        input: await logo,
        left: 75,
        top: 72,
      },
      ...artLayers,
    ])
    .png()
    .toBuffer();
}

const cache = new Map<string, Promise<Buffer>>();
export function artwork(art: Artwork, { category, href }: ArtworkDetail = {}) {
  const icon = href && referenceIcon(href, undefined, "original");
  const key = `${art}:${icon ?? category ?? ""}`;
  let image = cache.get(key);
  if (!image) {
    image = backdrop(art, category, icon);
    cache.set(key, image);
  }
  return image;
}
