export const DEFAULT_BRAND = "Polygossa";

export function brandName(configured: string | undefined): string {
  return (configured ?? "").trim() || DEFAULT_BRAND;
}

export const BRAND = brandName(process.env.BRAND_NAME);

export function markLetters(brand: string): [string, string, string, string] {
  const letters = [...brand.toLocaleUpperCase()].filter((c) => /\p{L}/u.test(c));
  return [letters[0] ?? "", letters[1] ?? "", letters[2] ?? "", letters[3] ?? ""];
}
