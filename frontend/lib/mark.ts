import { markLetters } from "./brand";

const HONEY = "#f2b33d";
const CARD = "#fffcf6";
const LINE = "#26336b";
const ON_HONEY = "#1d2033";
const TILE = 52;
const AT = [[6, 6], [62, 6], [6, 62], [62, 62]] as const;

export function markSvg(brand: string): string {
  const letters = markLetters(brand);
  const tiles = AT.map(([x, y], i) => {
    const fill = i === 0 ? HONEY : CARD;
    const ink = i === 0 ? ON_HONEY : LINE;
    const rect = `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="9" fill="${fill}" stroke="${LINE}" stroke-width="4"/>`;
    const text = letters[i]
      ? `<text x="${x + TILE / 2}" y="${y + 38}" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="600" fill="${ink}">${letters[i]}</text>`
      : "";
    return rect + text;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${tiles.join("")}</svg>`;
}
