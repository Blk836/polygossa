import { describe, expect, it } from "vitest";
import { accentsFor, capital, insertAt } from "./accents";

describe("accentsFor", () => {
  it("gives each language its accented letters", () => {
    expect(accentsFor("fr")).toEqual(["é", "è", "ê", "ë", "à", "â", "ç", "î", "ï", "ô", "û", "ù", "ü", "œ", "«", "»"]);
    expect(accentsFor("es")).toEqual(["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"]);
    expect(accentsFor("de")).toEqual(["ä", "ö", "ü", "ß"]);
    expect(accentsFor("it")).toEqual(["à", "è", "é", "ì", "ò", "ù"]);
    expect(accentsFor("pt")).toEqual(["á", "â", "ã", "à", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"]);
  });

  it("gives no row for languages typed with an input method", () => {
    for (const lang of ["ja", "zh", "ko", "en"]) expect(accentsFor(lang)).toEqual([]);
  });
});

describe("capital", () => {
  it("capitalises letters and leaves the rest", () => {
    expect(capital("é")).toBe("É");
    expect(capital("œ")).toBe("Œ");
    expect(capital("ß")).toBe("ß");
    expect(capital("«")).toBe("«");
    expect(capital("¿")).toBe("¿");
  });
});

describe("insertAt", () => {
  it("replaces the selection and puts the cursor after the letter", () => {
    expect(insertAt("caf", 3, 3, "é")).toEqual({ value: "café", caret: 4 });
    expect(insertAt("cafe", 3, 4, "é")).toEqual({ value: "café", caret: 4 });
    expect(insertAt("lve", 0, 0, "é")).toEqual({ value: "élve", caret: 1 });
  });
});
