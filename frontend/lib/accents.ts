const ACCENTS: Record<string, string[]> = {
  fr: ["é", "è", "ê", "ë", "à", "â", "ç", "î", "ï", "ô", "û", "ù", "ü", "œ", "«", "»"],
  es: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  de: ["ä", "ö", "ü", "ß"],
  it: ["à", "è", "é", "ì", "ò", "ù"],
  pt: ["á", "â", "ã", "à", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"],
};

export function accentsFor(language: string): string[] {
  return ACCENTS[language] ?? [];
}

export function capital(letter: string): string {
  const upper = letter.toUpperCase();
  return upper.length === 1 ? upper : letter;
}

export function insertAt(value: string, start: number, end: number, letter: string): { value: string; caret: number } {
  return { value: value.slice(0, start) + letter + value.slice(end), caret: start + letter.length };
}

export function typeInto(el: HTMLTextAreaElement | HTMLInputElement, letter: string, setValue: (value: string) => void) {
  const end = el.value.length;
  const next = insertAt(el.value, el.selectionStart ?? end, el.selectionEnd ?? end, letter);
  setValue(next.value);
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(next.caret, next.caret);
  });
}
