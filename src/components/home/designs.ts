export const designs = [
  "trace",
  "signal",
  "casebook",
  "console",
  "atlas",
] as const;

export type Design = (typeof designs)[number];
