// Each column encodes one byte of a reference's path, most significant bit first.
export function traceMarks(identifier: string) {
  const bytes = new TextEncoder().encode(identifier);
  return Array.from({ length: 60 }, (_, column) => {
    const byte = bytes[column % bytes.length];
    return Array.from({ length: 8 }, (_value, bit) =>
      byte & (128 >> bit) ? `M${column * 7} ${bit * 13}v10` : ""
    ).join("");
  }).join("");
}
