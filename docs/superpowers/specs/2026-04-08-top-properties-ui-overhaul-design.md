# Top Properties Bar — UI/UX Overhaul

## Summary

Redesign the top properties toolbar from a flat, utilitarian row of raw inputs into a polished, Canva-inspired toolbar using pill-grouped controls, unified color/gradient picking, and a position popover. The goal is a friendly, spacious, elegant editing experience that follows the existing design system tokens.

## Design Decisions

| Question | Decision |
|----------|----------|
| Overall direction | Full visual overhaul — too cramped, generic, poor discoverability |
| Visual reference | Canva — friendly, spacious, rounded controls with clear labels |
| Toolbar style | **Pill Groups** — controls grouped in soft pill containers with subtle backgrounds, active states use white cards with micro-shadows |
| Position/size controls | **Popover** — click a button to reveal X/Y/W/H in a dropdown panel, keeping toolbar focused on creative controls |
| Color picking | **Color swatch button** — click opens a popover with hex input and preset palette swatches |
| Gradient picking | **Merged with fill** — one swatch button opens a popover with Solid/Gradient tabs |
| Empty/multi-select state | **Subtle hint** — refined centered message with better typography |

## Visual Design

### Toolbar Container
- **Height**: 52px (up from 48px) for more breathing room
- **Background**: `bg-background` with `border-b` bottom border
- **Padding**: `px-4` horizontal
- **Layout**: `flex items-center gap-3`
- **Content alignment**: `justify-center` (centered controls)

### Pill Groups
Each logical group of controls is wrapped in a pill container:
- **Background**: `bg-muted`
- **Border radius**: `rounded-lg` (uses `--radius-lg` = 10px)
- **Padding**: `p-0.5` (2px) internal padding around buttons
- **Inner buttons**: `rounded-md` with `hover:bg-background/60`
- **Active/selected state**: `bg-background shadow-sm` — white card pops out of the muted pill

### Dividers
- Thin vertical separators between pill groups
- **Style**: `w-px h-4 bg-border`
- Only between major groups, not inside pills

### Typography
- Labels (like "Fill", "Stroke"): removed from toolbar — rely on icons and tooltips instead
- Font size display: `text-sm font-medium`
- All interactive elements get `Tooltip` wrappers for discoverability

## Control Layout Per Element Type

### Text Element
```
[FontPicker Pill] | [Size ±  Pill] | [Bold Pill] | [Align L/C/R Pill] | [Color Swatch] | [Position Popover]
```

1. **Font Picker Pill**: Uses existing `FontPicker` component, styled to match pill aesthetic with `bg-muted rounded-lg` wrapper, max-width 160px
2. **Font Size Pill**: Minus button + size value display + Plus button, all in a single `bg-muted rounded-lg` container. Size value is a compact input (`w-12 text-center`)
3. **Bold Toggle Pill**: Single button in a pill. Active: `bg-background shadow-sm`
4. **Alignment Pill**: Three icon buttons (AlignLeft, AlignCenter, AlignRight) in one pill. Active alignment gets `bg-background shadow-sm`
5. **Color Swatch**: 24px × 24px rounded-lg swatch showing current `element.style.color`. Click opens `ColorPickerPopover`
6. **Position Popover Button**: Ghost button with crosshair/grid icon. Click opens `PositionPopover` with X, Y, W fields + Arrange controls

### Shape Element
```
[Fill Swatch] | [Stroke Swatch] | [Stroke Width Pill] | [Opacity Pill] | [Position Popover]
```

1. **Fill Swatch**: 24px × 24px rounded-lg swatch showing current fill (solid color or CSS gradient preview). Click opens `FillPickerPopover` with Solid/Gradient tabs
2. **Stroke Swatch**: 24px × 24px rounded-lg swatch with a ring/border style to differentiate from fill. Click opens `ColorPickerPopover`
3. **Stroke Width Pill**: Compact `bg-muted rounded-lg` pill with a small number input (`w-12`)
4. **Opacity Pill**: Compact `bg-muted rounded-lg` pill with percentage input (`w-12`), "%" suffix
5. **Position Popover Button**: Same as text — opens popover with X, Y, W, H fields + Arrange controls

### Image Element
```
[Opacity Pill] | [Rotation Pill] | [Position Popover]
```

1. **Opacity Pill**: Same as shape
2. **Rotation Pill**: `bg-muted rounded-lg` pill with degree input and rotation icon
3. **Position Popover Button**: Opens popover with X, Y, W, H fields + Arrange controls

## New Components

### ColorPickerPopover
A popover for picking solid colors.

**Structure:**
```
┌─────────────────────────┐
│  Hex Input: [#333333]   │
│                         │
│  ● ● ● ● ● ● ● ● ●   │
│  ● ● ● ● ● ● ● ● ●   │
│  (18 preset swatches)   │
└─────────────────────────┘
```

- **Hex input**: Text input with "#" prefix, validates hex color
- **Preset swatches**: 18 design-friendly colors in a 9×2 grid
  - Row 1: Black, Dark Gray, Gray, Light Gray, White, Red, Orange, Yellow, Green
  - Row 2: Teal, Blue, Indigo, Purple, Pink, Rose, Brown, Navy, Slate
- Each swatch is a 24px × 24px `rounded-md` button
- Current color gets a checkmark overlay or ring indicator
- Built with existing `Popover` component

### FillPickerPopover (Shape fill only)
Extends ColorPickerPopover with gradient support.

**Structure:**
```
┌─────────────────────────┐
│  [Solid] [Gradient] tabs│
│─────────────────────────│
│  (Solid tab):           │
│  Same as ColorPicker    │
│                         │
│  (Gradient tab):        │
│  ┌───┐ ┌───┐ ┌───┐    │
│  │ ▓ │ │ ▓ │ │ ▓ │    │
│  └───┘ └───┘ └───┘    │
│  (12 preset gradients)  │
└─────────────────────────┘
```

- Two tabs at top: "Solid" and "Gradient" using simple toggle buttons
- **Solid tab**: identical to `ColorPickerPopover`
- **Gradient tab**: 12 preset gradients from existing `GradientPicker` logic, displayed as 4×3 grid of 48px × 32px `rounded-md` preview cards
- Active tab determined by current fill type (string = solid, object = gradient)
- Absorbs the existing `gradient-picker.tsx` logic

### PositionPopover
A popover for position, size, and arrange controls.

**Structure:**
```
┌─────────────────────────────┐
│  Position                   │
│  ┌─── X ───┐ ┌─── Y ───┐  │
│  │   120   │ │    80    │  │
│  └─────────┘ └─────────┘  │
│                             │
│  Size                       │
│  ┌─── W ───┐ ┌─── H ───┐  │
│  │   400   │ │   200    │  │
│  └─────────┘ └─────────┘  │
│                             │
│  ─────────────────────────  │
│  Arrange                    │
│  [⊡↓] [↓] [↑] [⊡↑]       │
└─────────────────────────────┘
```

- **Position section**: X and Y inputs in a 2-column grid, labels above inputs
- **Size section**: W and H inputs (H hidden for text elements which only have W)
- **Arrange section**: separated by a subtle divider, four icon buttons for layer ordering (Send to back, Send backward, Bring forward, Bring to front)
- All inputs are `h-8` with `text-center` and `rounded-md`
- Labels use `text-xs text-muted-foreground font-medium`

## Empty & Multi-select States

### No Selection
```
<div className="flex h-[52px] items-center justify-center border-b bg-background">
  <span className="text-sm font-medium text-muted-foreground">
    Select an element to edit properties
  </span>
</div>
```

### Multi-select
```
<div className="flex h-[52px] items-center justify-center border-b bg-background">
  <span className="text-sm font-medium text-muted-foreground">
    {count} elements selected
  </span>
</div>
```

## Files Changed

| File | Change |
|------|--------|
| `src/components/editor/top-properties.tsx` | Full rewrite — new pill-grouped layout, all three element type toolbars |
| `src/components/editor/gradient-picker.tsx` | Removed — logic absorbed into FillPickerPopover |
| New: inline in `top-properties.tsx` or extracted | `ColorPickerPopover`, `FillPickerPopover`, `PositionPopover` components |

## Files NOT Changed
- No store changes
- No type changes
- No changes to other editor components
- All existing shadcn/ui components used as-is
- All theme tokens used as-is

## Design Tokens Used
- `bg-muted` — pill group backgrounds
- `bg-background` — active/selected state within pills
- `bg-accent` — hover states
- `text-muted-foreground` — secondary text, labels
- `text-foreground` — primary text, values
- `border` — dividers, popover borders
- `shadow-sm` — active button elevation within pills
- `rounded-lg` — pill containers
- `rounded-md` — buttons inside pills, swatches
- `--radius` scale — consistent border radius
