import type { ReferencePage } from "./families/page";
import { LOGO_URL, SITE_NAME, SITE_URL } from "./site";

const WHITESPACE_PATTERN = /\s+/gu;
export const TRAILING_PUNCTUATION_PATTERN = /[\s.,;:!-]+$/u;
interface BreadcrumbItem {
  name: string;
  path: string;
}

export function collapseWhitespace(text: string): string {
  return text.replaceAll(WHITESPACE_PATTERN, " ").trim();
}

const SCRIPT_UNSAFE_CHARACTERS: Record<string, string> = {
  "&": String.raw`\u0026`,
  "<": String.raw`\u003c`,
  ">": String.raw`\u003e`,
  "\u2028": String.raw`\u2028`,
  "\u2029": String.raw`\u2029`,
};
const SCRIPT_UNSAFE_PATTERN = /[&<>\u2028\u2029]/gu;

export function serializeJsonForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll(
    SCRIPT_UNSAFE_PATTERN,
    (character) => SCRIPT_UNSAFE_CHARACTERS[character] ?? character
  );
}

export function truncateAtWord(text: string, maxLength: number): string {
  const clean = collapseWhitespace(text);
  if (clean.length <= maxLength) {
    return clean;
  }
  const cut = clean.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(TRAILING_PUNCTUATION_PATTERN, "")}…`;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      item: new URL(item.path, SITE_URL).toString(),
      name: item.name,
      position: index + 1,
    })),
  };
}

interface FaqEntry {
  question: string;
  answer: string;
}

export function buildFaqJsonLd(entries: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
      name: entry.question,
    })),
  };
}

export function buildCollectionJsonLd(
  name: string,
  description: string,
  paths: string[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    description,
    isPartOf: { "@type": "WebSite", url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: paths.map((path, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_URL}${path}`,
      })),
    },
    name,
  };
}

interface Article {
  about: string;
  author: string | string[];
  description: string;
  headline: string;
  keywords: string[];
  source?: string;
}

export function buildArticleJsonLd(page: ReferencePage, article: Article) {
  const person = (name: string) => ({ "@type": "Person", name });
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    about: {
      "@type": "Thing",
      description: article.about,
      name: "Digital Forensics",
    },
    author: Array.isArray(article.author)
      ? article.author.map(person)
      : person(article.author),
    description: article.description,
    headline: article.headline.slice(0, 110),
    image: `${SITE_URL}${page.imagePath}`,
    inLanguage: "en",
    isBasedOn: article.source,
    keywords: article.keywords.join(", "),
    mainEntityOfPage: { "@id": `${SITE_URL}${page.path}`, "@type": "WebPage" },
    publisher: {
      "@type": "Organization",
      logo: { "@type": "ImageObject", url: LOGO_URL },
      name: SITE_NAME,
      url: SITE_URL,
    },
    dateModified: page.dates?.modified,
    datePublished: page.dates?.published,
  };
}
