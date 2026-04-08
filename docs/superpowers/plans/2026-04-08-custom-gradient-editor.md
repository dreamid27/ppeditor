# Custom Gradient Editor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the preset-only gradient tab with a full custom gradient editor featuring draggable stops, angle control, and preset quick-start.

**Architecture:** Add a `GradientEditor` component inside `fill-picker-popover.tsx` that manages local drag state and renders the interactive gradient bar. The existing `FillPickerPopover` delegates to this component when the Gradient tab is active.

**Tech Stack:** React (useState, useRef, useCallback, useEffect), pointer events for drag, Tailwind CSS 4, existing Input component.

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/components/editor/fill-picker-popover.tsx` | Modify | Replace gradient preset grid (lines 197-208) with GradientEditor component |

---

### Task 1: Add GradientEditor component and integrate into gradient tab

**Files:**
- Modify: `src/components/editor/fill-picker-popover.tsx`

- [ ] **Step 1: Add helper function for color interpolation**

Add this function after the existing `getFillColor` function (after line 53) in `fill-picker-popover.tsx`:

```tsx
function lerpColor(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}
```

- [ ] **Step 2: Add the GradientEditor component**

Add this component after the `lerpColor` function and before the `FillPickerPopoverProps` interface:

```tsx
import type { GradientStop } from '@/lib/document/types';
```

Add this to the existing import on line 3 so it becomes:
```tsx
import type { Fill, GradientStop, LinearGradient } from '@/lib/document/types';
```

Then add the component:

```tsx
const MAX_STOPS = 3;
const MIN_STOPS = 2;

interface GradientEditorProps {
  gradient: LinearGradient;
  onChange: (gradient: LinearGradient) => void;
}

function GradientEditor({ gradient, onChange }: GradientEditorProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const colorInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOffBar, setDragOffBar] = useState(false);
  const stops = gradient.stops;

  const updateStop = (index: number, updates: Partial<GradientStop>) => {
    const newStops = stops.map((s, i) => (i === index ? { ...s, ...updates } : s));
    onChange({ ...gradient, stops: newStops });
  };

  const addStop = () => {
    if (stops.length >= MAX_STOPS) return;
    // Find the widest gap between consecutive stops
    let maxGap = 0;
    let gapIndex = 0;
    const sorted = [...stops].sort((a, b) => a.position - b.position);
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].position - sorted[i].position;
      if (gap > maxGap) {
        maxGap = gap;
        gapIndex = i;
      }
    }
    const pos = (sorted[gapIndex].position + sorted[gapIndex + 1].position) / 2;
    const color = lerpColor(sorted[gapIndex].color, sorted[gapIndex + 1].color, 0.5);
    const newStops = [...stops, { position: pos, color }].sort((a, b) => a.position - b.position);
    onChange({ ...gradient, stops: newStops });
  };

  const removeStop = (index: number) => {
    if (stops.length <= MIN_STOPS) return;
    const newStops = stops.filter((_, i) => i !== index);
    onChange({ ...gradient, stops: newStops });
  };

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (stops.length >= MAX_STOPS || !barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    // Find neighboring stops for color interpolation
    const sorted = [...stops].sort((a, b) => a.position - b.position);
    let left = sorted[0];
    let right = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].position <= pos && sorted[i + 1].position >= pos) {
        left = sorted[i];
        right = sorted[i + 1];
        break;
      }
    }
    const t = right.position === left.position ? 0.5 : (pos - left.position) / (right.position - left.position);
    const color = lerpColor(left.color, right.color, t);
    const newStops = [...stops, { position: pos, color }].sort((a, b) => a.position - b.position);
    onChange({ ...gradient, stops: newStops });
  };

  const handlePointerDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragIndex(index);
    setDragOffBar(false);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragIndex === null || !barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const distFromBar = Math.abs(e.clientY - (rect.top + rect.height / 2));
    setDragOffBar(distFromBar > 30 && stops.length > MIN_STOPS);
    updateStop(dragIndex, { position: pos });
  };

  const handlePointerUp = () => {
    if (dragIndex !== null && dragOffBar) {
      removeStop(dragIndex);
    }
    setDragIndex(null);
    setDragOffBar(false);
  };

  const cssGradient = gradientToCss(gradient);

  return (
    <div className="flex flex-col gap-3">
      {/* Preview */}
      <div
        className="h-10 rounded-lg border border-border/40"
        style={{ background: cssGradient }}
      />

      {/* Stop bar */}
      <div
        ref={barRef}
        className="relative h-6 cursor-crosshair"
        onClick={handleBarClick}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <div
          className="absolute inset-x-0 top-[7px] h-3 rounded-full"
          style={{ background: cssGradient }}
        />
        {stops.map((stop, i) => (
          <div
            key={i}
            className={cn(
              'absolute top-0 flex h-6 w-5 -translate-x-1/2 cursor-grab items-center justify-center rounded-md border-2 border-white shadow-md transition-opacity active:cursor-grabbing',
              dragIndex === i && dragOffBar && 'opacity-40'
            )}
            style={{ left: `${stop.position * 100}%`, background: stop.color }}
            onPointerDown={(e) => handlePointerDown(i, e)}
            onClick={(e) => {
              e.stopPropagation();
              colorInputRefs.current[i]?.click();
            }}
          >
            <input
              ref={(el) => { colorInputRefs.current[i] = el; }}
              type="color"
              value={stop.color}
              onChange={(e) => updateStop(i, { color: e.target.value })}
              className="sr-only"
            />
          </div>
        ))}
      </div>

      {/* Angle control */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Angle</span>
        <input
          type="range"
          min={0}
          max={360}
          value={gradient.angle}
          onChange={(e) => onChange({ ...gradient, angle: Number(e.target.value) })}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-muted accent-primary [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground"
        />
        <div className="flex items-center">
          <Input
            type="number"
            min={0}
            max={360}
            value={gradient.angle}
            onChange={(e) => onChange({ ...gradient, angle: Number(e.target.value) % 361 })}
            className="h-7 w-14 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          />
          <span className="text-xs text-muted-foreground">°</span>
        </div>
      </div>

      {/* Add stop button */}
      {stops.length < MAX_STOPS && (
        <button
          className="flex items-center justify-center gap-1 rounded-lg border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          onClick={addStop}
        >
          + Add stop
        </button>
      )}

      {/* Divider */}
      <div className="h-px bg-border" />

      {/* Presets */}
      <div>
        <span className="mb-2 block text-[10px] uppercase tracking-wide text-muted-foreground">Presets</span>
        <div className="grid grid-cols-6 gap-1.5">
          {GRADIENT_PRESETS.map((preset) => (
            <button
              key={preset.name}
              className="h-5 rounded transition-transform hover:scale-110"
              style={{ background: gradientToCss(preset.gradient) }}
              onClick={() => onChange(preset.gradient)}
              title={preset.name}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Replace the gradient tab content in FillPickerPopover**

In the `FillPickerPopover` component, replace the gradient tab content (the `else` branch, currently lines 197-208):

Replace:
```tsx
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {GRADIENT_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  className="h-8 w-12 rounded-md border border-border/40 transition-transform hover:scale-105"
                  style={{ background: gradientToCss(preset.gradient) }}
                  onClick={() => onGradientChange(preset.gradient)}
                  title={preset.name}
                />
              ))}
            </div>
          )}
```

With:
```tsx
          ) : (
            <GradientEditor
              gradient={isGradient ? fill : { type: 'linear', angle: 90, stops: [{ position: 0, color: solidColor || '#000000' }, { position: 1, color: '#ffffff' }] }}
              onChange={onGradientChange}
            />
          )}
```

- [ ] **Step 4: Update imports**

The React import at line 1 already has `useRef` and `useState` which is all that's needed. No change required.

Update the types import at line 3:
```tsx
import type { Fill, GradientStop, LinearGradient } from '@/lib/document/types';
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Manual testing**

Run `npm run dev` and test:
1. Select a shape, click the fill swatch, switch to Gradient tab
2. Verify the gradient preview bar shows correctly
3. Drag stops left/right — gradient updates live
4. Click a stop — native color picker opens, color changes live
5. Click empty area on the bar — new stop appears (up to 3)
6. Drag a stop vertically off the bar — stop is removed (if > 2 stops)
7. Adjust angle slider — preview updates live
8. Type angle in input — preview updates
9. Click a preset — loads into the editor for further customization
10. Click "+ Add stop" — adds stop at the widest gap

- [ ] **Step 7: Commit**

```bash
git add src/components/editor/fill-picker-popover.tsx
git commit -m "feat(ui): add custom gradient editor with draggable stops and angle control"
```
