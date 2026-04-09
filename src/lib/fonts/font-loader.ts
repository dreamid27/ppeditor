const loadedFonts = new Set<string>();
const loadingFonts = new Set<string>();

export function loadFont(family: string): void {
  if (loadedFonts.has(family) || loadingFonts.has(family)) return;

  loadingFonts.add(family);

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;
  link.onload = () => {
    loadedFonts.add(family);
    loadingFonts.delete(family);
  };
  link.onerror = () => {
    loadingFonts.delete(family);
  };

  document.head.appendChild(link);
}

export function isFontLoaded(family: string): boolean {
  return loadedFonts.has(family);
}

export function loadFonts(families: Array<string>): void {
  families.forEach(loadFont);
}
