# Custom Gradient Editor Design

## Summary

Replace the preset-only Gradient tab in `FillPickerPopover` with a full custom gradient editor featuring a draggable stop bar, angle control, and preset quick-start options. Supports 2-3 gradient stops.

## Design Decisions

| Question | Decision |
|----------|----------|
| Stop count | 2-3 stops — covers 95% of use cases, keeps UI simple |
| Interaction style | Figma-like — draggable stops on a gradient bar |
| Layout | All-in-one gradient tab with preview, stops, angle, add button, and presets |
| Delete stops | Drag off — drag a stop vertically away from the bar to remove it (min 2 enforced) |

## Gradient Tab Layout (top to bottom)

### 1. Gradient Preview Bar
- Rounded rectangle (`rounded-lg`, height ~40px) showing the live gradient
- Updates in real-time as stops/angle change

### 2. Gradient Stop Bar
- Thin horizontal bar (`h-3 rounded-full`) showing the gradient
- Draggable stop markers positioned along the bar:
  - Each stop: `w-5 h-6 rounded-md` rectangle filled with its color, white border, small shadow
  - **Click** a stop: opens native `<input type="color">` for that stop
  - **Drag** horizontally: changes stop position (0-1 range, mapped to bar width)
  - **Drag off** vertically (>20px away from bar): removes the stop. If only 2 stops remain, the stop snaps back (cannot go below 2).
  - **Click empty area** of the bar: adds a new stop at that position (max 3). New stop color is interpolated from neighbors.
- Stops are constrained: cannot drag past neighboring stops

### 3. Angle Control
- Row with "Angle" label, a range slider (`<input type="range">`), and a number input with "°" suffix
- Range: 0-360 degrees
- Slider and input are synced

### 4. Add Stop Button
- Dashed outline button: `+ Add stop`
- Only visible when fewer than 3 stops exist
- Adds a new stop at the midpoint between the two widest-spaced existing stops
- New stop color interpolated from neighbors

### 5. Divider
- `h-px bg-border` separator

### 6. Presets Section
- Small label: "Presets" in `text-[10px] uppercase text-muted-foreground`
- Compact 6-column grid of the 12 existing gradient presets as small rounded swatches
- **Clicking a preset** loads its stops and angle into the editor state above (does not close the popover)
- This allows users to start from a preset and customize it

## Interaction Details

- **Stop positions**: Stored as 0-1 float, mapped to pixel offset by multiplying by bar width
- **Drag constraints**: Stops cannot overlap. Min gap of ~2% between stops.
- **Color interpolation** for new stops: simple RGB lerp between the two neighboring stop colors
- **Live updates**: Every drag/click fires `onGradientChange(gradient)` immediately so the canvas updates in real-time
- **Minimum stops**: Always 2. Drag-off is prevented when only 2 remain (stop snaps back).
- **Maximum stops**: 3. "Add stop" button hidden when 3 stops exist. Click-on-bar also disabled at 3.

## Implementation Approach

All changes are contained within `src/components/editor/fill-picker-popover.tsx`:
- Extract the Gradient tab content into a new `GradientEditor` component defined in the same file
- `GradientEditor` manages local drag state (`useState` for dragging stop index, `useRef` for bar element)
- Uses `onPointerDown/onPointerMove/onPointerUp` for cross-platform drag support
- Hidden `<input type="color">` per stop, triggered by click

## Files Changed

| File | Change |
|------|--------|
| `src/components/editor/fill-picker-popover.tsx` | Replace gradient preset grid with full GradientEditor component |

## Files NOT Changed
- `color-picker-popover.tsx` — untouched
- `position-popover.tsx` — untouched
- `top-properties.tsx` — untouched
- `src/lib/document/types.ts` — `LinearGradient` and `GradientStop` already support multiple stops
- Store — untouched

## Types (existing, no changes needed)

```typescript
interface GradientStop {
  position: number;  // 0-1
  color: string;     // hex
  opacity?: number;  // 0-1, defaults to 1
}

interface LinearGradient {
  type: 'linear';
  angle: number;     // degrees
  stops: GradientStop[];
}
```
