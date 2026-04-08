# Gradient Picker for Top Toolbar

## Summary

Add a gradient preset picker button to the top toolbar for shapes, allowing users to quickly apply predefined gradient fills.

## Context

The codebase already supports gradients:
- **Data model**: `LinearGradient` type with angle and color stops in `src/lib/document/types.ts`
- **Import**: PPTX gradient parsing in `src/lib/import/pptx-parser.ts`
- **Export**: Gradient export in `src/lib/export/pptx-exporter.ts`
- **Rendering**: Konva.js gradient support in `src/components/editor/elements/shape-node.tsx`

What's missing is a UI to create and edit gradients.

## Design

### UI Layout

In `ShapeTopProperties` (top toolbar), add a gradient button after the existing fill color input:

```
[Fill Color Picker] [Gradient Button] [Stroke Color] [Stroke Width] ...
```

- **Gradient Button**: Icon showing a gradient swatch
- **Dropdown**: 3x4 grid of preset gradient swatches (12 presets)
- **Clear option**: "Solid Color" button at bottom to remove gradient and revert to solid fill
- **Active state**: Button shows the current gradient if shape has one applied

### Gradient Presets

12 preset gradients:

| Name | Colors | Angle |
|------|--------|-------|
| Ocean | #0066ff → #00ccff | 90° |
| Sunset | #ff6b6b → #ffc93c | 45° |
| Purple Haze | #667eea → #764ba2 | 135° |
| Mint | #11998e → #38ef7d | 90° |
| Peach | #ff9a9e → #fecfef | 45° |
| Steel | #485563 → #29323c | 180° |
| Sky | #a1c4fd → #c2e9fb | 90° |
| Fire | #f12711 → #f5af19 | 45° |
| Forest | #134e5e → #71b280 | 90° |
| Lavender | #e0c3fc → #8ec5fc | 135° |
| Gold | #f7971e → #ffd200 | 45° |
| Charcoal | #373b44 → #4286f4 | 135° |

Each preset is a full `LinearGradient` object:
```typescript
{
  type: 'linear',
  angle: 90,  // varies per preset
  stops: [
    { position: 0, color: '#0066ff' },
    { position: 1, color: '#00ccff' }
  ]
}
```

### Component Structure

New file: `src/components/editor/gradient-picker.tsx`

```
GradientPicker
├── Trigger Button (Blend icon from lucide-react, sized to match adjacent fill color input)
├── Popover (using existing ui/popover.tsx)
│   ├── Preset Grid (3 columns × 4 rows)
│   │   └── GradientSwatch (clickable, shows CSS gradient preview)
│   └── "Solid Color" button (clears gradient)
```

**Props Interface:**
```typescript
interface GradientPickerProps {
  element: ShapeElement;  // Pass full element, following existing pattern in ShapeTopProperties
}
```

The component accesses `currentSlideId` and store actions (`pushHistory`, `updateElement`) internally via `useEditorStore()`.

**State Management:**
- Use controlled state (`open`, `setOpen`) to manage popover visibility
- Close popover after any selection (swatch or "Solid Color")
- Follow Base UI Popover patterns from existing `ui/popover.tsx`

**Popover Positioning:** Position below trigger button, aligned to start.

### Behavior

- Click swatch → calls `pushHistory()` then `updateElement(currentSlideId, elementId, { style: { fill: selectedGradient } })` for undo/redo support
- Click "Solid Color" → calls `pushHistory()` then sets `style.fill` to the first stop's color
- Popover uses controlled open state, closes after selection
- Button has visual indicator (highlighted border) when current shape has a gradient applied

### Integration

- Import `GradientPicker` in `top-properties.tsx`
- Place after the fill color input in `ShapeTopProperties`
- Pass `element` prop: `<GradientPicker element={element} />`

### Data Flow

1. User clicks gradient swatch
2. `GradientPicker` calls `pushHistory()` to save current state for undo
3. `GradientPicker` calls `updateElement(currentSlideId, elementId, { style: { fill: selectedGradient } })`
4. Store updates the element immutably via Immer
5. `ShapeNode` re-renders, `getKonvaFillProps()` converts gradient to Konva format
6. Export already handles `LinearGradient` → no changes needed

### Edge Cases

- **Multiple selection**: `GradientPicker` component does not render when multiple shapes selected (conditional rendering in `top-properties.tsx`, same pattern as existing fill color input)
- **Non-shape elements**: `GradientPicker` only appears for shapes (not text/images)
- **Existing gradient on shape**: Button shows gradient indicator; "Solid Color" converts to first stop color
- **Fill color picker interaction**: When gradient is applied, fill color picker shows first stop color; editing it calls `pushHistory()` then converts back to solid fill
- **Already solid fill**: "Solid Color" button is disabled (grayed out, not clickable) when fill is already a string (not a gradient)
- **Malformed gradient**: If gradient has empty stops array (shouldn't happen but defensive), fall back to default color `#3b82f6`

## Files to Create/Modify

- **Create**: `src/components/editor/gradient-picker.tsx` - New gradient picker component
- **Modify**: `src/components/editor/top-properties.tsx` - Add GradientPicker to ShapeTopProperties

## Out of Scope

- Custom gradient editor (angle, stop positions, add/remove stops)
- Gradient presets for text elements
- Radial gradients
- Saving custom gradients
