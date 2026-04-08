# Rich Font Picker Design

## Summary

Replace the hardcoded 7-font dropdown with a searchable combobox featuring ~200 curated Google Fonts, organized by category, with on-demand font loading for previews.

## Architecture

### New Files

1. **`src/data/google-fonts.json`** — Bundled catalog of ~200 popular Google Fonts
   - Each entry: `{ family: string, category: "sans-serif" | "serif" | "display" | "handwriting" | "monospace", variants: string[] }`
   - Curated from Google Fonts by popularity
   - No API key needed — this is static metadata only

2. **`src/lib/fonts/font-loader.ts`** — Font loading utility
   - `loadFont(family: string): void` — Injects a `<link>` tag pointing to `fonts.googleapis.com/css2?family=...&display=swap`
   - Maintains a `Set<string>` of already-loaded fonts to avoid duplicate loads
   - `isFontLoaded(family: string): boolean` — Check if font is already loaded

3. **`src/components/ui/font-picker.tsx`** — Searchable font combobox
   - Built with existing `cmdk` (command menu) + `popover` components
   - Category filter tabs: All, Sans Serif, Serif, Display, Handwriting, Monospace
   - Search input to filter fonts by name
   - Each font item shows its name rendered in the actual font
   - Uses `IntersectionObserver` to lazy-load fonts as items scroll into view
   - Props: `value: string`, `onValueChange: (value: string) => void`

### Modified Files

4. **`src/components/properties/text-properties.tsx`**
   - Remove hardcoded `fonts` array
   - Replace `Select` component with new `FontPicker` component
   - No other changes needed

## Data Flow

1. User opens font picker -> popover shows searchable list from bundled JSON
2. As font items scroll into view -> `IntersectionObserver` triggers `loadFont()` from Google Fonts CDN
3. Font preview renders in the actual typeface once loaded
4. User selects font -> `onValueChange` fires -> element style updated with new `fontFamily`

## Scope Boundaries

- No API key required — Google Fonts CSS CDN is public
- Bundled JSON contains only metadata (names, categories), not font files
- No changes to `TextStyle` type, editor store, or import/export logic
- Export to PPTX continues working — already uses `fontFamily` as a string
- The 2 existing `@fontsource-variable` fonts (Figtree, Geist) remain for app UI; the font picker fonts load from Google CDN

## Categories

| Category    | Example Fonts                              |
|-------------|-------------------------------------------|
| Sans Serif  | Roboto, Open Sans, Lato, Montserrat       |
| Serif       | Playfair Display, Merriweather, Lora      |
| Display     | Lobster, Pacifico, Bebas Neue             |
| Handwriting | Dancing Script, Caveat, Satisfy           |
| Monospace   | Fira Code, Source Code Pro, JetBrains Mono|
