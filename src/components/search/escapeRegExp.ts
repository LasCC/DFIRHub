const REGEX_SPECIAL_CHARACTERS = /[.*+?^${}()|[\]\\]/gu;

export const escapeRegExp = (value: string): string =>
  value.replaceAll(REGEX_SPECIAL_CHARACTERS, "\\$&");
