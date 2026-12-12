import { readFileSync } from "node:fs";

import { create } from "fontkitten";
import type { ReactNode } from "react";
import satori from "satori";
import type { Font } from "satori";
import sharp from "sharp";

import type { EventLogEvent } from "./eventlogs";
import type { KapeTarget } from "./kapefiles";
import { artifactCaption, eventCaption, registryCaption } from "./ogCaptions";
import type { RegistryArtifact } from "./registry";
import { SITE_NAME } from "./site";

const WIDTH = 1200;
const HEIGHT = 630;
const TEXT_WIDTH = 610;
const SANS = "IBM Plex Sans";
const MONO = "OpenMono";
const ACCENT = "#34d399";
const CAPTION = "#c2c2ca";
const WORD_BREAK = /(?<=\s|[-_/])/u;
const NAME_BREAK = /(?<=[a-z\d])(?=[A-Z])/u;

type Artwork =
  | "artifact"
  | "collection"
  | "converter"
  | "event"
  | "home"
  | "registry";

const logo = `data:image/svg+xml;base64,${readFileSync("public/favicon.svg", "base64")}`;
const illustrations = new Map<Artwork, string>();

function illustration(art: Artwork) {
  let src = illustrations.get(art);
  if (!src) {
    // Share the same text-free Trace artwork across every card in a family.
    src = `data:image/png;base64,${readFileSync(`src/assets/og/${art}.png`, "base64")}`;
    illustrations.set(art, src);
  }
  return src;
}

function plex(weight: 400 | 500 | 600) {
  return readFileSync(
    `node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-${weight}-normal.woff`
  );
}

// Satori accepts WOFF, not the WOFF2 files used by the browser.
const faces = {
  title: { name: SANS, weight: 600, data: plex(600) },
  caption: { name: SANS, weight: 400, data: plex(400) },
  meaning: { name: SANS, weight: 500, data: plex(500) },
  label: {
    name: MONO,
    weight: 400,
    data: readFileSync("src/assets/fonts/OpenMono-Regular.woff"),
  },
} as const;
const fonts: Font[] = Object.values(faces);

function measure(data: Buffer, tracking: number) {
  const font = create(data);
  if (font.isCollection) {
    throw new Error("Expected an individual OG typeface");
  }
  return (text: string) =>
    font
      .glyphsForString(text)
      .reduce(
        (width, glyph) =>
          width + glyph.advanceWidth / font.unitsPerEm + tracking,
        0
      );
}

function typeStyle(
  face: keyof typeof faces,
  tracking: number,
  max: number,
  wrapBelow: number,
  lineHeight: number
) {
  const { data, name, weight } = faces[face];
  return {
    fontFamily: name,
    fontWeight: weight,
    tracking,
    max,
    wrapBelow,
    lineHeight,
    width: measure(data, tracking),
  };
}

const title = typeStyle("title", -0.047, 116, 64, 1.045);
const caption = typeStyle("caption", -0.02, 41, 34, 1.19);
const meaning = typeStyle("meaning", -0.027, 54, 41, 1.12);
const label = typeStyle("label", -0.028, 33, 25, 1.14);

// Prefer whole words. KAPE identifiers with no spaces can break at a case change.
function fit(text: string, style: typeof title) {
  const { width, max, wrapBelow } = style;
  const single = Math.min(max, Math.floor(TEXT_WIDTH / width(text)));
  if (single >= wrapBelow) {
    return { text, size: single };
  }
  let parts = text.split(WORD_BREAK);
  if (parts.length === 1) {
    parts = text.split(NAME_BREAK);
  }
  let best = { text, size: single };
  for (let i = 1; i < parts.length; i++) {
    const left = parts.slice(0, i).join("").trim();
    const right = parts.slice(i).join("").trim();
    const size = Math.floor(TEXT_WIDTH / Math.max(width(left), width(right)));
    if (size > best.size) {
      best = { text: `${left}\n${right}`, size };
    }
  }
  return { ...best, size: Math.min(best.size, max, 82) };
}

function line(text: string, style: typeof title, color: string) {
  const { fontFamily, fontWeight, lineHeight, tracking } = style;
  const { text: fitted, size } = fit(text, style);
  return (
    <div
      style={{
        color,
        fontFamily,
        fontWeight,
        lineHeight,
        fontSize: size,
        letterSpacing: tracking * size,
        whiteSpace: "pre",
      }}
    >
      {fitted}
    </div>
  );
}

async function renderCard(art: Artwork, body: ReactNode) {
  const svg = await satori(
    <div
      style={{
        backgroundColor: "#09090b",
        color: "#fafafa",
        display: "flex",
        fontFamily: SANS,
        height: HEIGHT,
        width: WIDTH,
      }}
    >
      <img
        alt=""
        src={illustration(art)}
        width={670}
        height={HEIGHT}
        style={{ position: "absolute", right: 0, top: 0 }}
      />
      <div
        style={{
          position: "absolute",
          left: 70,
          top: 105,
          display: "flex",
          alignItems: "center",
          fontSize: 43,
          fontWeight: 600,
          letterSpacing: -1.85,
          gap: 15,
        }}
      >
        <img alt="" src={logo} width={53} height={53} />
        {SITE_NAME}
      </div>
      <div
        style={{
          position: "absolute",
          top: art === "home" ? 169 : art === "converter" ? 172 : 176,
          height: 400,
          left: 72,
          width: TEXT_WIDTH,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
        }}
      >
        {body}
      </div>
    </div>,
    { fonts, height: HEIGHT, width: WIDTH }
  );
  return sharp(Buffer.from(svg))
    .png({ palette: true, effort: 1, dither: 0 })
    .toBuffer();
}

function referenceCard(
  art: Exclude<Artwork, "home" | "converter">,
  category: string,
  name: string,
  detail: string
) {
  const event = art === "event";
  return renderCard(
    art,
    <>
      {line(category, label, ACCENT)}
      <div
        style={{
          display: "flex",
          marginTop: 20,
          marginLeft: -4,
          marginBottom: 18,
        }}
      >
        {line(name, event ? { ...title, max: 109 } : title, "#fafafa")}
      </div>
      {line(detail, event ? meaning : caption, CAPTION)}
    </>
  );
}

export function renderArtifactCard(target: KapeTarget) {
  return referenceCard(
    target.isCompound ? "collection" : "artifact",
    target.isCompound ? "KAPE collection" : "Windows artifact",
    target.name,
    artifactCaption(target)
  );
}

export function renderRegistryCard(artifact: RegistryArtifact) {
  return referenceCard(
    "registry",
    "Windows Registry",
    artifact.name,
    registryCaption(artifact)
  );
}

export function renderEventLogCard(event: EventLogEvent) {
  return referenceCard(
    "event",
    `${event.channelLabel} log`,
    `Event ${event.eventId}`,
    eventCaption(event)
  );
}

export function renderDefaultCard() {
  const dot = (
    <div
      style={{ backgroundColor: ACCENT, borderRadius: 3, width: 6, height: 6 }}
    />
  );
  return renderCard(
    "home",
    <>
      <div
        style={{
          fontSize: 74,
          fontWeight: 600,
          letterSpacing: -3.63,
          lineHeight: 1.045,
          whiteSpace: "pre",
          marginLeft: -4,
          marginBottom: 38,
        }}
      >
        {"Windows forensic\nartifacts, explained."}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          color: CAPTION,
          fontSize: 35,
          letterSpacing: -0.94,
        }}
      >
        File paths{dot}Registry keys{dot}Event IDs
      </div>
    </>
  );
}

export function renderConverterCard() {
  return renderCard(
    "converter",
    <>
      <div
        style={{
          fontSize: 99,
          fontWeight: 600,
          letterSpacing: -4.65,
          lineHeight: 1,
          whiteSpace: "pre",
          marginLeft: -4,
          marginBottom: 32,
        }}
      >
        {"Sigma rule\nconverter"}
      </div>
      {line("Splunk, KQL, Elastic and more", caption, CAPTION)}
    </>
  );
}

export async function pngResponse(
  image: Promise<Uint8Array>
): Promise<Response> {
  const png = await image;
  return new Response(png as BodyInit, {
    headers: { "Content-Type": "image/png" },
  });
}

export function cardPaths<T>(pages: () => T[]): T[] {
  return process.env.SKIP_OG_IMAGES === "1" ? [] : pages();
}
