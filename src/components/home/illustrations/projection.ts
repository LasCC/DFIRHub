// The drawings use (1, .5), (-1, .5) and (0, -1) as unit steps.
// Foreshorten x so all three have the same length and meet at 120°.
export function isometric(x: number, y: number, zoom: number) {
  const scaleX = (Math.sqrt(3) / 2) * zoom;
  return `translate(${x} ${y}) scale(${scaleX} ${zoom}) translate(${-x} ${-y})`;
}
