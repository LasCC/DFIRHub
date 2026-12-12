import type { GitDates } from "../gitDates";

export interface ReferencePage {
  path: string;
  imagePath: string;
  dates?: GitDates;
  noindex: boolean;
  link?: { name: string; description: string };
}
