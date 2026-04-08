# Gradient Picker Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a gradient preset picker button to the top toolbar for shapes.

**Architecture:** Create a new `GradientPicker` component that uses the existing Popover UI. The component displays 12 preset gradients in a 3x4 grid. Clicking a swatch applies the gradient; clicking "Solid Color" reverts to solid fill.

**Tech Stack:** React, TypeScript, Base UI Popover, Lucide icons, Tailwind CSS

**Spec:** `docs/superpowers/specs/2026-04-08-gradient-picker-design.md`

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/components/editor/gradient-picker.tsx` | Create | GradientPicker component with presets and popover |
| `src/components/editor/top-properties.tsx` | Modify | Import and render GradientPicker in ShapeTopProperties |

---

## Chunk 1: GradientPicker Component

### Task 1: Create gradient presets constant

**Files:**
- Create: `src/components/editor/gradient-picker.tsx`

- [ ] **Step 1: Create the file with gradient presets**

```typescript
// src/components/editor/gradient-picker.tsx

import type { LinearGradient } from '@/lib/document/types';

export const GRADIENT_PRESETS: { name: string; gradient: LinearGradient }[] = [
  {
    name: 'Ocean',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#0066ff' },
        { position: 1, color: '#00ccff' },
      ],
    },
  },
  {
    name: 'Sunset',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#ff6b6b' },
        { position: 1, color: '#ffc93c' },
      ],
    },
  },
  {
    name: 'Purple Haze',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#667eea' },
        { position: 1, color: '#764ba2' },
      ],
    },
  },
  {
    name: 'Mint',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#11998e' },
        { position: 1, color: '#38ef7d' },
      ],
    },
  },
  {
    name: 'Peach',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#ff9a9e' },
        { position: 1, color: '#fecfef' },
      ],
    },
  },
  {
    name: 'Steel',
    gradient: {
      type: 'linear',
      angle: 180,
      stops: [
        { position: 0, color: '#485563' },
        { position: 1, color: '#29323c' },
      ],
    },
  },
  {
    name: 'Sky',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#a1c4fd' },
        { position: 1, color: '#c2e9fb' },
      ],
    },
  },
  {
    name: 'Fire',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#f12711' },
        { position: 1, color: '#f5af19' },
      ],
    },
  },
  {
    name: 'Forest',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#134e5e' },
        { position: 1, color: '#71b280' },
      ],
    },
  },
  {
    name: 'Lavender',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#e0c3fc' },
        { position: 1, color: '#8ec5fc' },
      ],
    },
  },
  {
    name: 'Gold',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#f7971e' },
        { position: 1, color: '#ffd200' },
      ],
    },
  },
  {
    name: 'Charcoal',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#373b44' },
        { position: 1, color: '#4286f4' },
      ],
    },
  },
];
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/gradient-picker.tsx
git commit -m "feat(gradient-picker): add gradient presets constant"
```

---

### Task 2: Add helper function for CSS gradient

**Files:**
- Modify: `src/components/editor/gradient-picker.tsx`

- [ ] **Step 1: Add gradientToCss helper function**

Add after the GRADIENT_PRESETS constant:

```typescript
/**
 * Convert LinearGradient to CSS linear-gradient string for preview
 */
function gradientToCss(gradient: LinearGradient): string {
  const stops = gradient.stops
    .map((stop) => `${stop.color} ${stop.position * 100}%`)
    .join(', ');
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/gradient-picker.tsx
git commit -m "feat(gradient-picker): add gradientToCss helper"
```

---

### Task 3: Create GradientPicker component skeleton

**Files:**
- Modify: `src/components/editor/gradient-picker.tsx`

- [ ] **Step 1: Add imports and component skeleton**

Update the existing import at the top of the file to add ShapeElement:

```typescript
import type { LinearGradient, ShapeElement } from '@/lib/document/types';
```

Then add the remaining imports:

```typescript
import { useState } from 'react';
import { Blend } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useEditorStore } from '@/stores/editor-store';
import { cn } from '@/lib/utils';
```

Add at the end of the file:

```typescript
interface GradientPickerProps {
  element: ShapeElement;
}

export function GradientPicker({ element }: GradientPickerProps) {
  const [open, setOpen] = useState(false);
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const currentFill = element.style.fill;
  const isGradient = typeof currentFill !== 'string';

  const handleSelectGradient = (gradient: LinearGradient) => {
    pushHistory();
    updateElement(currentSlideId, element.id, {
      style: { ...element.style, fill: gradient },
    });
    setOpen(false);
  };

  const handleSolidColor = () => {
    if (!isGradient) return;
    const firstColor = currentFill.stops[0]?.color || '#3b82f6';
    pushHistory();
    updateElement(currentSlideId, element.id, {
      style: { ...element.style, fill: firstColor },
    });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-8 w-8', isGradient && 'ring-2 ring-primary')}
          title="Gradient fill"
        >
          <Blend className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-3"
      >
        <div className="grid grid-cols-3 gap-2">
          {GRADIENT_PRESETS.map((preset) => (
            <button
              key={preset.name}
              className="h-8 w-8 rounded-md border border-border hover:ring-2 hover:ring-primary"
              style={{ background: gradientToCss(preset.gradient) }}
              onClick={() => handleSelectGradient(preset.gradient)}
              title={preset.name}
            />
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-2 w-full"
          onClick={handleSolidColor}
          disabled={!isGradient}
        >
          Solid Color
        </Button>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/gradient-picker.tsx
git commit -m "feat(gradient-picker): add GradientPicker component"
```

---

## Chunk 2: Integration

### Task 4: Integrate GradientPicker into ShapeTopProperties

**Files:**
- Modify: `src/components/editor/top-properties.tsx:340-370`

- [ ] **Step 1: Add import for GradientPicker**

Add to the imports at the top of the file:

```typescript
import { GradientPicker } from './gradient-picker';
```

- [ ] **Step 2: Add GradientPicker after fill color input**

In `ShapeTopProperties`, find this section (around line 354-367):

```typescript
      {/* Fill Color */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Fill</span>
        <Input
          type="color"
          value={getFillColor(element.style.fill)}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, fill: e.target.value },
            })
          }
          className="h-8 w-10 cursor-pointer p-1"
        />
      </div>
```

Replace with:

```typescript
      {/* Fill Color */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Fill</span>
        <Input
          type="color"
          value={getFillColor(element.style.fill)}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, fill: e.target.value },
            })
          }
          className="h-8 w-10 cursor-pointer p-1"
        />
        <GradientPicker element={element} />
      </div>
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/top-properties.tsx
git commit -m "feat(gradient-picker): integrate into ShapeTopProperties toolbar"
```

---

## Chunk 3: Manual Testing

### Task 5: Manual verification

- [ ] **Step 1: Start dev server**

Run: `bun run dev`

- [ ] **Step 2: Test gradient picker**

1. Open the app in browser
2. Create or select a shape
3. Verify the gradient button (Blend icon) appears next to fill color
4. Click the gradient button - verify popover opens with 12 gradient swatches in 3x4 grid
5. Click a gradient swatch - verify shape fill changes to gradient
6. Verify the gradient button now has a ring border (active state)
7. Click "Solid Color" button - verify shape reverts to solid fill
8. Verify undo (Cmd+Z) works after applying gradient

- [ ] **Step 3: Test edge cases**

1. Apply gradient, then use fill color picker - verify it converts to solid color
2. With solid fill, verify "Solid Color" button is disabled
3. Select multiple shapes - verify gradient picker doesn't appear (already handled by `TopProperties` component at lines 121-129 which shows "N elements selected" instead of rendering `ShapeTopProperties`)

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat(gradient-picker): complete gradient preset picker for shapes"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Create gradient presets constant | `gradient-picker.tsx` |
| 2 | Add CSS gradient helper | `gradient-picker.tsx` |
| 3 | Create GradientPicker component | `gradient-picker.tsx` |
| 4 | Integrate into ShapeTopProperties | `top-properties.tsx` |
| 5 | Manual verification | - |
