export interface ReferencePage {
  path: string;
  imagePath: string;
  modified?: string;
  noindex: boolean;
  link?: { name: string; description: string };
}
