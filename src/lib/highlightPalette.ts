// Shared by the static samples, browser highlighter and Monaco. The editor
// surface and text colors also cover plain text before highlighting loads.
export const codePalette = {
  dark: {
    background: "#161516",
    selection: "#442f24",
    text: "#e1ddda",
    keyword: "#ff9b67",
    command: "#ffc184",
    variable: "#91c7fa",
    string: "#9bd4c8",
    constant: "#c6adf5",
    punctuation: "#acaaa9",
    comment: "#a09da1",
    error: "#ff8a87",
  },
  light: {
    background: "#faf8f6",
    selection: "#f6e5d9",
    text: "#343136",
    keyword: "#a84211",
    command: "#925000",
    variable: "#165d91",
    string: "#136255",
    constant: "#7442aa",
    punctuation: "#645e68",
    comment: "#68636b",
    error: "#ad333a",
  },
};

export type CodeTheme = keyof typeof codePalette;
