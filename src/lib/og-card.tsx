import { readFileSync } from "node:fs";

import { create } from "fontkitten";
import type { ReactNode } from "react";
import satori from "satori";
import type { Font } from "satori";
import sharp from "sharp";

import type { EventLogEvent } from "./eventlogs";
import type { EvidenceArtifact } from "./evidence";
import type { Framework } from "./frameworks";
import type { KapeTarget } from "./kapefiles";
import { accent, artwork, HEIGHT, WIDTH } from "./ogArtwork";
import type { Artwork, ArtworkDetail } from "./ogArtwork";
import { artifactCaption, eventCaption, registryCaption } from "./ogCaptions";
import type { SectionCard } from "./ogSections";
import { RESULT_KINDS } from "./references";
import type { RegistryArtifact } from "./registry";
import { artifactPath, eventLogPath, registryPath } from "./routes";
import { SITE_NAME } from "./site";

const TEXT_WIDTH = 610;
const SANS = "Instrument Sans";
const MONO = "OpenMono";
const CAPTION = "#c2c2ca";
const LIST_BREAK = /(?<=, )/u;
const WORD_BREAK = /(?<=\s|[-_/])/u;
const NAME_BREAK = /(?<=[a-z\d])(?=[A-Z])/u;

function sans(weight: 400 | 500 | 600) {
  return readFileSync(
    `node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-${weight}-normal.woff`
  );
}

// Satori accepts WOFF, not the WOFF2 files used by the browser.
const faces = {
  title: { name: SANS, weight: 600, data: sans(600) },
  caption: { name: SANS, weight: 400, data: sans(400) },
  meaning: { name: SANS, weight: 500, data: sans(500) },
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
const caption = typeStyle("caption", -0.02, 39, 31, 1.2);
const meaning = typeStyle("meaning", -0.027, 54, 41, 1.12);
const label = typeStyle("label", -0.028, 28, 19, 1.17);

// Prefer whole words. KAPE identifiers with no spaces can break at a case change.
function fit(text: string, style: typeof title) {
  const { width, max, wrapBelow } = style;
  const single = Math.min(max, Math.floor(TEXT_WIDTH / width(text)));
  if (single >= wrapBelow) {
    return { text, size: single };
  }
  // Wrap lists between entries so names like Remote Desktop stay together.
  let parts = text.split(text.includes(", and ") ? LIST_BREAK : WORD_BREAK);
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

async function renderCard(
  art: Artwork,
  body: ReactNode,
  detail?: ArtworkDetail
) {
  const bg = await artwork(art, detail);
  const svg = await satori(
    <div
      style={{
        color: "#fafafa",
        display: "flex",
        fontFamily: SANS,
        height: HEIGHT,
        width: WIDTH,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 152,
          top: 76,
          display: "flex",
          fontSize: 44,
          fontWeight: 600,
          letterSpacing: -2,
        }}
      >
        {SITE_NAME}
      </div>
      <div
        style={{
          position: "absolute",
          top: 164,
          height: 410,
          left: 76,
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
  return sharp(bg)
    .composite([{ input: Buffer.from(svg) }])
    .png({
      palette: art !== "home" && art !== "converter" && art !== "dashboard",
      effort: 2,
      dither: 0.7,
    })
    .toBuffer();
}

function referenceCard(
  art: Exclude<Artwork, "home">,
  labelText: string,
  name: string,
  detail: string,
  image?: ArtworkDetail
) {
  const event = art === "eventlogs";
  return renderCard(
    art,
    <>
      {line(labelText, label, accent(art))}
      <div
        style={{
          display: "flex",
          marginTop: 16,
          marginLeft: -4,
          marginBottom: 18,
        }}
      >
        {line(name, event ? { ...title, max: 106 } : title, "#fafafa")}
      </div>
      {line(detail, event ? meaning : caption, CAPTION)}
    </>,
    image
  );
}

export function renderArtifactCard(target: KapeTarget) {
  return referenceCard(
    target.isCompound ? "collections" : "artifacts",
    target.isCompound ? "Artifact collection" : "Windows artifact",
    target.name,
    artifactCaption(target),
    { category: target.category, href: artifactPath(target.slug) }
  );
}

export function renderRegistryCard(artifact: RegistryArtifact) {
  return referenceCard(
    "registry",
    "Windows Registry",
    artifact.name,
    registryCaption(artifact),
    { href: registryPath(artifact.slug), category: artifact.category }
  );
}

export function renderFrameworkCard(profile: Framework) {
  return referenceCard(
    "ai-framework",
    "AI Framework",
    profile.name,
    `${profile.findings.length} forensic findings`,
    { href: profile.href, category: "AI tools" }
  );
}

export function renderEvidenceCard(artifact: EvidenceArtifact) {
  return referenceCard(
    artifact.catalog.id,
    RESULT_KINDS[artifact.catalog.kind].singular,
    artifact.name,
    artifact.category,
    { href: artifact.href, category: artifact.icon }
  );
}

export function renderEventLogCard(event: EventLogEvent) {
  return referenceCard(
    "eventlogs",
    `${event.channelLabel} log`,
    `Event ${event.eventId}`,
    eventCaption(event),
    { href: eventLogPath(event.slug), category: event.category }
  );
}

export function renderDefaultCard() {
  const dot = (
    <div
      style={{
        backgroundColor: accent("home"),
        borderRadius: 4,
        width: 7,
        height: 7,
      }}
    />
  );
  return renderCard(
    "home",
    <>
      <div
        style={{
          fontSize: 80,
          fontWeight: 600,
          letterSpacing: -3,
          lineHeight: 1,
          marginLeft: -4,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          marginBottom: 36,
        }}
      >
        <div>Digital forensics,</div>
        <div style={{ display: "flex", color: CAPTION }}>
          explained<span style={{ color: accent("home") }}>.</span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          color: CAPTION,
          fontSize: 34,
          letterSpacing: -0.94,
        }}
      >
        Artifacts{dot}File paths{dot}Event IDs
      </div>
    </>
  );
}

export function renderConverterCard() {
  return referenceCard(
    "converter",
    "Detection engineering",
    "Sigma rule converter",
    "Splunk, KQL, Elastic and more"
  );
}

export function renderSectionCard({
  source,
  label: customLabel,
  heading,
  caption: subtitle,
  category,
}: SectionCard) {
  const sectionLabel = [
    "linux",
    "containers",
    "kubernetes",
    "cloud",
    "ai-framework",
    "dashboard",
  ].includes(source)
    ? "Digital forensics"
    : "Windows forensics";
  return referenceCard(source, customLabel ?? sectionLabel, heading, subtitle, {
    category,
  });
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
