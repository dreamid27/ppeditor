# Rich Font Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 7-font hardcoded dropdown with a searchable combobox featuring ~200 curated Google Fonts, categorized and lazy-loaded.

**Architecture:** Bundled JSON catalog of font metadata → font-loader utility that injects Google Fonts CDN links on demand → FontPicker combobox component using existing `cmdk` + `@base-ui/react` Popover → integrated into TextProperties panel.

**Tech Stack:** React 19, cmdk, @base-ui/react Popover, IntersectionObserver, Google Fonts CSS CDN

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `src/data/google-fonts.ts` | Create | Typed array of ~200 curated Google Fonts with family name and category |
| `src/lib/fonts/font-loader.ts` | Create | Load fonts on demand from Google Fonts CDN, track loaded state |
| `src/components/ui/font-picker.tsx` | Create | Searchable combobox with category tabs, lazy font preview loading |
| `src/components/properties/text-properties.tsx` | Modify | Replace `Select` with `FontPicker` |

---

### Task 1: Create Google Fonts Catalog

**Files:**
- Create: `src/data/google-fonts.ts`

- [ ] **Step 1: Create the font catalog file**

Create `src/data/google-fonts.ts` with a typed array of ~200 popular Google Fonts. Each entry has `family` (string) and `category` (one of the 5 Google Font categories). The list is ordered by popularity.

```ts
export type FontCategory = 'sans-serif' | 'serif' | 'display' | 'handwriting' | 'monospace';

export interface GoogleFont {
  family: string;
  category: FontCategory;
}

export const FONT_CATEGORIES: { value: FontCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sans-serif', label: 'Sans Serif' },
  { value: 'serif', label: 'Serif' },
  { value: 'display', label: 'Display' },
  { value: 'handwriting', label: 'Handwriting' },
  { value: 'monospace', label: 'Monospace' },
];

export const googleFonts: GoogleFont[] = [
  // Sans Serif (~80 fonts)
  { family: 'Roboto', category: 'sans-serif' },
  { family: 'Open Sans', category: 'sans-serif' },
  { family: 'Noto Sans', category: 'sans-serif' },
  { family: 'Montserrat', category: 'sans-serif' },
  { family: 'Lato', category: 'sans-serif' },
  { family: 'Poppins', category: 'sans-serif' },
  { family: 'Roboto Condensed', category: 'sans-serif' },
  { family: 'Inter', category: 'sans-serif' },
  { family: 'Oswald', category: 'sans-serif' },
  { family: 'Raleway', category: 'sans-serif' },
  { family: 'Nunito', category: 'sans-serif' },
  { family: 'Nunito Sans', category: 'sans-serif' },
  { family: 'Ubuntu', category: 'sans-serif' },
  { family: 'Rubik', category: 'sans-serif' },
  { family: 'Work Sans', category: 'sans-serif' },
  { family: 'Roboto Slab', category: 'sans-serif' },
  { family: 'Mukta', category: 'sans-serif' },
  { family: 'Kanit', category: 'sans-serif' },
  { family: 'Quicksand', category: 'sans-serif' },
  { family: 'Mulish', category: 'sans-serif' },
  { family: 'Barlow', category: 'sans-serif' },
  { family: 'Titillium Web', category: 'sans-serif' },
  { family: 'DM Sans', category: 'sans-serif' },
  { family: 'Fira Sans', category: 'sans-serif' },
  { family: 'Manrope', category: 'sans-serif' },
  { family: 'Heebo', category: 'sans-serif' },
  { family: 'IBM Plex Sans', category: 'sans-serif' },
  { family: 'Karla', category: 'sans-serif' },
  { family: 'Libre Franklin', category: 'sans-serif' },
  { family: 'Josefin Sans', category: 'sans-serif' },
  { family: 'Arimo', category: 'sans-serif' },
  { family: 'Dosis', category: 'sans-serif' },
  { family: 'Cabin', category: 'sans-serif' },
  { family: 'Barlow Condensed', category: 'sans-serif' },
  { family: 'Anton', category: 'sans-serif' },
  { family: 'Hind', category: 'sans-serif' },
  { family: 'Oxygen', category: 'sans-serif' },
  { family: 'Assistant', category: 'sans-serif' },
  { family: 'Archivo', category: 'sans-serif' },
  { family: 'Overpass', category: 'sans-serif' },
  { family: 'Exo 2', category: 'sans-serif' },
  { family: 'Maven Pro', category: 'sans-serif' },
  { family: 'Signika', category: 'sans-serif' },
  { family: 'Catamaran', category: 'sans-serif' },
  { family: 'Prompt', category: 'sans-serif' },
  { family: 'Questrial', category: 'sans-serif' },
  { family: 'Comfortaa', category: 'sans-serif' },
  { family: 'Abel', category: 'sans-serif' },
  { family: 'Outfit', category: 'sans-serif' },
  { family: 'Asap', category: 'sans-serif' },
  { family: 'Figtree', category: 'sans-serif' },
  { family: 'Lexend', category: 'sans-serif' },
  { family: 'Red Hat Display', category: 'sans-serif' },
  { family: 'Public Sans', category: 'sans-serif' },
  { family: 'Plus Jakarta Sans', category: 'sans-serif' },
  { family: 'Urbanist', category: 'sans-serif' },
  { family: 'Space Grotesk', category: 'sans-serif' },
  { family: 'Sora', category: 'sans-serif' },
  { family: 'Noto Sans Display', category: 'sans-serif' },
  { family: 'Yantramanav', category: 'sans-serif' },
  { family: 'Acme', category: 'sans-serif' },
  { family: 'Rajdhani', category: 'sans-serif' },
  { family: 'Sarabun', category: 'sans-serif' },
  { family: 'Varela Round', category: 'sans-serif' },
  { family: 'Teko', category: 'sans-serif' },
  { family: 'Chakra Petch', category: 'sans-serif' },
  { family: 'Archivo Narrow', category: 'sans-serif' },
  { family: 'Cairo', category: 'sans-serif' },
  { family: 'Bebas Neue', category: 'sans-serif' },
  { family: 'Jost', category: 'sans-serif' },
  { family: 'Geologica', category: 'sans-serif' },
  { family: 'Geist', category: 'sans-serif' },

  // Serif (~40 fonts)
  { family: 'Merriweather', category: 'serif' },
  { family: 'Playfair Display', category: 'serif' },
  { family: 'PT Serif', category: 'serif' },
  { family: 'Lora', category: 'serif' },
  { family: 'Noto Serif', category: 'serif' },
  { family: 'Libre Baskerville', category: 'serif' },
  { family: 'EB Garamond', category: 'serif' },
  { family: 'Bitter', category: 'serif' },
  { family: 'Crimson Text', category: 'serif' },
  { family: 'Source Serif 4', category: 'serif' },
  { family: 'Cormorant Garamond', category: 'serif' },
  { family: 'Spectral', category: 'serif' },
  { family: 'Domine', category: 'serif' },
  { family: 'DM Serif Display', category: 'serif' },
  { family: 'Zilla Slab', category: 'serif' },
  { family: 'Vollkorn', category: 'serif' },
  { family: 'Cardo', category: 'serif' },
  { family: 'Arvo', category: 'serif' },
  { family: 'Cormorant', category: 'serif' },
  { family: 'Crimson Pro', category: 'serif' },
  { family: 'Alegreya', category: 'serif' },
  { family: 'IBM Plex Serif', category: 'serif' },
  { family: 'Unna', category: 'serif' },
  { family: 'Brygada 1918', category: 'serif' },
  { family: 'Old Standard TT', category: 'serif' },
  { family: 'Gelasio', category: 'serif' },
  { family: 'Fraunces', category: 'serif' },
  { family: 'Bodoni Moda', category: 'serif' },
  { family: 'Newsreader', category: 'serif' },
  { family: 'Literata', category: 'serif' },
  { family: 'Instrument Serif', category: 'serif' },
  { family: 'Young Serif', category: 'serif' },

  // Display (~40 fonts)
  { family: 'Lobster', category: 'display' },
  { family: 'Pacifico', category: 'display' },
  { family: 'Abril Fatface', category: 'display' },
  { family: 'Righteous', category: 'display' },
  { family: 'Alfa Slab One', category: 'display' },
  { family: 'Fredoka', category: 'display' },
  { family: 'Bungee', category: 'display' },
  { family: 'Baloo 2', category: 'display' },
  { family: 'Lilita One', category: 'display' },
  { family: 'Passion One', category: 'display' },
  { family: 'Staatliches', category: 'display' },
  { family: 'Changa', category: 'display' },
  { family: 'Calistoga', category: 'display' },
  { family: 'Luckiest Guy', category: 'display' },
  { family: 'Bree Serif', category: 'display' },
  { family: 'Squada One', category: 'display' },
  { family: 'Carter One', category: 'display' },
  { family: 'Dela Gothic One', category: 'display' },
  { family: 'Fugaz One', category: 'display' },
  { family: 'Bungee Inline', category: 'display' },
  { family: 'Bangers', category: 'display' },
  { family: 'Rubik Mono One', category: 'display' },
  { family: 'Silkscreen', category: 'display' },
  { family: 'Press Start 2P', category: 'display' },
  { family: 'Rampart One', category: 'display' },
  { family: 'Nabla', category: 'display' },
  { family: 'Rubik Glitch', category: 'display' },
  { family: 'Tourney', category: 'display' },
  { family: 'Climate Crisis', category: 'display' },
  { family: 'Protest Revolution', category: 'display' },

  // Handwriting (~30 fonts)
  { family: 'Dancing Script', category: 'handwriting' },
  { family: 'Indie Flower', category: 'handwriting' },
  { family: 'Caveat', category: 'handwriting' },
  { family: 'Satisfy', category: 'handwriting' },
  { family: 'Great Vibes', category: 'handwriting' },
  { family: 'Kalam', category: 'handwriting' },
  { family: 'Shadows Into Light', category: 'handwriting' },
  { family: 'Architects Daughter', category: 'handwriting' },
  { family: 'Patrick Hand', category: 'handwriting' },
  { family: 'Sacramento', category: 'handwriting' },
  { family: 'Permanent Marker', category: 'handwriting' },
  { family: 'Amatic SC', category: 'handwriting' },
  { family: 'Courgette', category: 'handwriting' },
  { family: 'Cookie', category: 'handwriting' },
  { family: 'Kaushan Script', category: 'handwriting' },
  { family: 'Gloria Hallelujah', category: 'handwriting' },
  { family: 'Handlee', category: 'handwriting' },
  { family: 'Marck Script', category: 'handwriting' },
  { family: 'Rock Salt', category: 'handwriting' },
  { family: 'Neucha', category: 'handwriting' },
  { family: 'Yellowtail', category: 'handwriting' },
  { family: 'Bad Script', category: 'handwriting' },
  { family: 'Edu Australia VIC WA NT Hand', category: 'handwriting' },
  { family: 'Leckerli One', category: 'handwriting' },
  { family: 'Pangolin', category: 'handwriting' },

  // Monospace (~15 fonts)
  { family: 'Roboto Mono', category: 'monospace' },
  { family: 'Source Code Pro', category: 'monospace' },
  { family: 'Fira Code', category: 'monospace' },
  { family: 'JetBrains Mono', category: 'monospace' },
  { family: 'IBM Plex Mono', category: 'monospace' },
  { family: 'Space Mono', category: 'monospace' },
  { family: 'Ubuntu Mono', category: 'monospace' },
  { family: 'Inconsolata', category: 'monospace' },
  { family: 'Courier Prime', category: 'monospace' },
  { family: 'Anonymous Pro', category: 'monospace' },
  { family: 'DM Mono', category: 'monospace' },
  { family: 'Overpass Mono', category: 'monospace' },
  { family: 'Red Hat Mono', category: 'monospace' },
  { family: 'Azeret Mono', category: 'monospace' },
  { family: 'Martian Mono', category: 'monospace' },
];
```

- [ ] **Step 2: Commit**

```bash
git add src/data/google-fonts.ts
git commit -m "feat(fonts): add curated Google Fonts catalog (~200 fonts)"
```

---

### Task 2: Create Font Loader Utility

**Files:**
- Create: `src/lib/fonts/font-loader.ts`

- [ ] **Step 1: Create the font loader**

Create `src/lib/fonts/font-loader.ts`. This utility injects `<link>` tags to load fonts from the Google Fonts CSS CDN. It tracks which fonts are already loaded to avoid duplicates.

```ts
const loadedFonts = new Set<string>();
const loadingFonts = new Set<string>();

export function loadFont(family: string): void {
  if (loadedFonts.has(family) || loadingFonts.has(family)) return;

  loadingFonts.add(family);

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}&display=swap`;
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

export function loadFonts(families: string[]): void {
  families.forEach(loadFont);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/fonts/font-loader.ts
git commit -m "feat(fonts): add on-demand font loader utility"
```

---

### Task 3: Create FontPicker Component

**Files:**
- Create: `src/components/ui/font-picker.tsx`

This is the main component — a searchable combobox using `cmdk` + `@base-ui/react` Popover with category filter tabs and IntersectionObserver for lazy font loading.

- [ ] **Step 1: Create the FontPicker component**

Create `src/components/ui/font-picker.tsx`:

```tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { googleFonts, FONT_CATEGORIES } from '@/data/google-fonts';
import type { FontCategory } from '@/data/google-fonts';
import { loadFont } from '@/lib/fonts/font-loader';
import { HugeiconsIcon } from '@hugeicons/react';
import { UnfoldMoreIcon, SearchIcon } from '@hugeicons/core-free-icons';
import { InputGroup, InputGroupAddon } from '@/components/ui/input-group';

interface FontPickerProps {
  value: string;
  onValueChange: (value: string) => void;
}

function FontItem({
  family,
  isSelected,
  onSelect,
}: {
  family: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadFont(family);
          observer.disconnect();
        }
      },
      { threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [family]);

  return (
    <CommandPrimitive.Item
      ref={ref}
      value={family}
      onSelect={onSelect}
      className={cn(
        'relative flex cursor-default items-center rounded-2xl px-3 py-2 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-selected:bg-muted data-selected:text-foreground',
        isSelected && 'bg-accent'
      )}
    >
      <span style={{ fontFamily: `"${family}", sans-serif` }}>{family}</span>
    </CommandPrimitive.Item>
  );
}

export function FontPicker({ value, onValueChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FontCategory | 'all'>('all');

  const filteredFonts =
    category === 'all'
      ? googleFonts
      : googleFonts.filter((f) => f.category === category);

  const handleSelect = useCallback(
    (family: string) => {
      loadFont(family);
      onValueChange(family);
      setOpen(false);
    },
    [onValueChange]
  );

  // Load the currently selected font on mount
  useEffect(() => {
    if (value) loadFont(value);
  }, [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'flex h-8 w-full items-center justify-between rounded-xl border border-input bg-transparent px-3 py-1 text-sm shadow-xs',
          'focus:outline-none focus:ring-1 focus:ring-ring'
        )}
      >
        <span style={{ fontFamily: `"${value}", sans-serif` }} className="truncate">
          {value}
        </span>
        <HugeiconsIcon icon={UnfoldMoreIcon} className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <CommandPrimitive
          className="flex size-full flex-col overflow-hidden bg-popover text-popover-foreground"
          shouldFilter={true}
        >
          <div className="p-1 pb-0">
            <InputGroup className="h-9 bg-input/50">
              <CommandPrimitive.Input
                placeholder="Search fonts..."
                value={search}
                onValueChange={setSearch}
                className="w-full text-sm outline-hidden"
              />
              <InputGroupAddon>
                <HugeiconsIcon icon={SearchIcon} strokeWidth={2} className="size-4 shrink-0 opacity-50" />
              </InputGroupAddon>
            </InputGroup>
          </div>

          <div className="flex gap-1 overflow-x-auto p-1.5 pb-0">
            {FONT_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  'shrink-0 rounded-lg px-2 py-1 text-xs font-medium transition-colors',
                  category === cat.value
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <CommandPrimitive.List className="no-scrollbar max-h-64 scroll-py-1 overflow-x-hidden overflow-y-auto p-1.5">
            <CommandPrimitive.Empty className="py-6 text-center text-sm text-muted-foreground">
              No fonts found.
            </CommandPrimitive.Empty>
            {filteredFonts.map((font) => (
              <FontItem
                key={font.family}
                family={font.family}
                isSelected={value === font.family}
                onSelect={() => handleSelect(font.family)}
              />
            ))}
          </CommandPrimitive.List>
        </CommandPrimitive>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/ui/font-picker.tsx
git commit -m "feat(fonts): add FontPicker combobox component"
```

---

### Task 4: Integrate FontPicker into TextProperties

**Files:**
- Modify: `src/components/properties/text-properties.tsx:1-155`

- [ ] **Step 1: Replace the Select with FontPicker**

In `src/components/properties/text-properties.tsx`:

1. Remove the `fonts` array (lines 23-31)
2. Remove the `Select*` imports (lines 6-12)
3. Add import for FontPicker:
   ```ts
   import { FontPicker } from '@/components/ui/font-picker';
   ```
4. Replace the Font Family `Select` block (lines 132-155) with:
   ```tsx
   <div>
     <Label className="text-xs">Font Family</Label>
     <FontPicker
       value={element.style.fontFamily}
       onValueChange={(value) => {
         handleChangeWithHistory({
           style: { ...element.style, fontFamily: value },
         });
       }}
     />
   </div>
   ```

- [ ] **Step 2: Verify the app runs**

```bash
npm run dev
```

Open the app, select a text element, and verify:
- Font picker opens with search
- Category tabs filter fonts
- Font names render in their actual typeface as they scroll into view
- Selecting a font applies it to the text element

- [ ] **Step 3: Run lint and typecheck**

```bash
npm run lint && npm run typecheck
```

Fix any issues.

- [ ] **Step 4: Commit**

```bash
git add src/components/properties/text-properties.tsx
git commit -m "feat(fonts): integrate FontPicker into text properties panel"
```
