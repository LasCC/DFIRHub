import type { LanguageRegistration } from "shiki";

// Shiki ships no Lucene grammar. This one covers what the Sigma Lucene,
// OpenSearch and Carbon Black backends emit: field:value pairs, boolean
// operators, quoted strings, regex, ranges, wildcards and escapes.
export const luceneGrammar = {
  name: "lucene",
  patterns: [
    { include: "#operator" },
    { include: "#field" },
    { include: "#string" },
    { include: "#regex" },
    { include: "#value" },
  ],
  repository: {
    escape: {
      match: "\\\\.",
      name: "constant.character.escape.lucene",
    },
    field: {
      captures: {
        1: { name: "entity.name.tag.field.lucene" },
        2: { name: "punctuation.separator.key-value.lucene" },
      },
      match: "((?:[A-Za-z_@]|\\\\.)(?:[\\w.@-]|\\\\.)*)(:)",
    },
    operator: {
      match: "\\b(?:AND|OR|NOT|TO)\\b|&&|\\|\\||!",
      name: "keyword.operator.logical.lucene",
    },
    regex: {
      begin: "/",
      end: "(?<!\\\\)/",
      name: "string.regexp.lucene",
    },
    string: {
      begin: '"',
      end: '"',
      name: "string.quoted.double.lucene",
      patterns: [{ include: "#escape" }],
    },
    value: {
      patterns: [
        { include: "#escape" },
        { match: "[*?]", name: "keyword.operator.wildcard.lucene" },
        { match: "\\b\\d+(?:\\.\\d+)?\\b", name: "constant.numeric.lucene" },
        { match: '[^\\s()":\\\\\\[\\]{}*?/]+', name: "string.unquoted.lucene" },
      ],
    },
  },
  scopeName: "source.lucene",
} satisfies LanguageRegistration;
