# Top Properties Bar UI Overhaul — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the top properties toolbar into a polished, Canva-inspired toolbar with pill-grouped controls, unified color/gradient fill picker, and a position/size popover.

**Architecture:** Extract three new sub-components (ColorPickerPopover, FillPickerPopover, PositionPopover) and rewrite the main TopProperties component to use pill-group layouts. The existing GradientPicker is absorbed into the new FillPickerPopover. All existing shadcn/ui components and theme tokens are used as-is.

**Tech Stack:** React, Tailwind CSS 4, shadcn/ui (Popover, Tabs, Button, Input, Tooltip), lucide-react icons, existing FontPicker component, Zustand store (unchanged).

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/components/editor/top-properties.tsx` | Rewrite | Main toolbar — pill-grouped layout, delegates to sub-components |
| `src/components/editor/color-picker-popover.tsx` | Create | Reusable color swatch + popover with hex input and preset swatches |
| `src/components/editor/fill-picker-popover.tsx` | Create | Shape fill picker — Solid/Gradient tabs, absorbs gradient-picker logic |
| `src/components/editor/position-popover.tsx` | Create | Position/Size/Arrange popover triggered from toolbar |
| `src/components/editor/gradient-picker.tsx` | Delete | Logic moved into fill-picker-popover.tsx |

---

### Task 1: Create ColorPickerPopover

**Files:**
- Create: `src/components/editor/color-picker-popover.tsx`

This component renders a small color swatch button. Clicking it opens a popover with a hex input and an 18-color preset palette.

- [ ] **Step 1: Create the ColorPickerPopover component**

Create `src/components/editor/color-picker-popover.tsx`:

```tsx
import { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const COLOR_PRESETS = [
  '#000000', '#374151', '#6b7280', '#9ca3af', '#d1d5db', '#ffffff',
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6',
  '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#78350f',
];

interface ColorPickerPopoverProps {
  color: string;
  onChange: (color: string) => void;
  tooltip?: string;
}

export function ColorPickerPopover({ color, onChange, tooltip = 'Color' }: ColorPickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [hexInput, setHexInput] = useState(color);

  const handleHexSubmit = () => {
    const hex = hexInput.startsWith('#') ? hexInput : `#${hexInput}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      onChange(hex);
    } else {
      setHexInput(color);
    }
  };

  return (
    <Popover open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) setHexInput(color);
    }}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <button
                  className="size-7 rounded-md border border-border/60 shadow-sm transition-shadow hover:shadow-md"
                  style={{ background: color }}
                />
              }
            />
          }
        />
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="w-auto p-3">
        <div className="flex flex-col gap-3">
          <Input
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={handleHexSubmit}
            onKeyDown={(e) => { if (e.key === 'Enter') handleHexSubmit(); }}
            className="h-8 font-mono text-sm"
            placeholder="#000000"
          />
          <div className="grid grid-cols-6 gap-1.5">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset}
                className={cn(
                  'flex size-7 items-center justify-center rounded-md border border-border/40 transition-transform hover:scale-110',
                  preset === '#ffffff' && 'border-border'
                )}
                style={{ background: preset }}
                onClick={() => {
                  onChange(preset);
                  setHexInput(preset);
                }}
              >
                {color.toLowerCase() === preset.toLowerCase() && (
                  <Check className={cn('size-3.5', preset === '#ffffff' || preset === '#d1d5db' || preset === '#9ca3af' ? 'text-gray-800' : 'text-white')} />
                )}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Verify it renders in isolation**

Temporarily import and render `<ColorPickerPopover color="#333333" onChange={console.log} />` in the existing `top-properties.tsx` TextTopProperties, replacing the current color input. Verify it renders, opens the popover, and color selection works.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/color-picker-popover.tsx
git commit -m "feat(ui): add ColorPickerPopover component with hex input and preset swatches"
```

---

### Task 2: Create FillPickerPopover (Solid + Gradient)

**Files:**
- Create: `src/components/editor/fill-picker-popover.tsx`
- Reference: `src/components/editor/gradient-picker.tsx` (will be deleted in Task 5)

This component shows a swatch that previews the current fill (solid or gradient). The popover has Solid/Gradient tabs.

- [ ] **Step 1: Create the FillPickerPopover component**

Create `src/components/editor/fill-picker-popover.tsx`:

```tsx
import { useState } from 'react';
import { Check } from 'lucide-react';
import type { Fill, LinearGradient } from '@/lib/document/types';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const COLOR_PRESETS = [
  '#000000', '#374151', '#6b7280', '#9ca3af', '#d1d5db', '#ffffff',
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6',
  '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#78350f',
];

export const GRADIENT_PRESETS: Array<{ name: string; gradient: LinearGradient }> = [
  { name: 'Ocean', gradient: { type: 'linear', angle: 90, stops: [{ position: 0, color: '#0066ff' }, { position: 1, color: '#00ccff' }] } },
  { name: 'Sunset', gradient: { type: 'linear', angle: 45, stops: [{ position: 0, color: '#ff6b6b' }, { position: 1, color: '#ffc93c' }] } },
  { name: 'Purple Haze', gradient: { type: 'linear', angle: 135, stops: [{ position: 0, color: '#667eea' }, { position: 1, color: '#764ba2' }] } },
  { name: 'Mint', gradient: { type: 'linear', angle: 90, stops: [{ position: 0, color: '#11998e' }, { position: 1, color: '#38ef7d' }] } },
  { name: 'Peach', gradient: { type: 'linear', angle: 45, stops: [{ position: 0, color: '#ff9a9e' }, { position: 1, color: '#fecfef' }] } },
  { name: 'Steel', gradient: { type: 'linear', angle: 180, stops: [{ position: 0, color: '#485563' }, { position: 1, color: '#29323c' }] } },
  { name: 'Sky', gradient: { type: 'linear', angle: 90, stops: [{ position: 0, color: '#a1c4fd' }, { position: 1, color: '#c2e9fb' }] } },
  { name: 'Fire', gradient: { type: 'linear', angle: 45, stops: [{ position: 0, color: '#f12711' }, { position: 1, color: '#f5af19' }] } },
  { name: 'Forest', gradient: { type: 'linear', angle: 90, stops: [{ position: 0, color: '#134e5e' }, { position: 1, color: '#71b280' }] } },
  { name: 'Lavender', gradient: { type: 'linear', angle: 135, stops: [{ position: 0, color: '#e0c3fc' }, { position: 1, color: '#8ec5fc' }] } },
  { name: 'Gold', gradient: { type: 'linear', angle: 45, stops: [{ position: 0, color: '#f7971e' }, { position: 1, color: '#ffd200' }] } },
  { name: 'Charcoal', gradient: { type: 'linear', angle: 135, stops: [{ position: 0, color: '#373b44' }, { position: 1, color: '#4286f4' }] } },
];

function gradientToCss(gradient: LinearGradient): string {
  const stops = gradient.stops.map((s) => `${s.color} ${s.position * 100}%`).join(', ');
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}

function getFillBackground(fill: Fill): string {
  if (typeof fill === 'string') return fill;
  return gradientToCss(fill);
}

function getFillColor(fill: Fill): string {
  if (typeof fill === 'string') return fill;
  return fill.stops[0]?.color || '#000000';
}

interface FillPickerPopoverProps {
  fill: Fill;
  onSolidChange: (color: string) => void;
  onGradientChange: (gradient: LinearGradient) => void;
}

export function FillPickerPopover({ fill, onSolidChange, onGradientChange }: FillPickerPopoverProps) {
  const isGradient = typeof fill !== 'string';
  const [tab, setTab] = useState<'solid' | 'gradient'>(isGradient ? 'gradient' : 'solid');
  const [open, setOpen] = useState(false);
  const solidColor = getFillColor(fill);
  const [hexInput, setHexInput] = useState(solidColor);

  const handleHexSubmit = () => {
    const hex = hexInput.startsWith('#') ? hexInput : `#${hexInput}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      onSolidChange(hex);
    } else {
      setHexInput(solidColor);
    }
  };

  return (
    <Popover open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) {
        setTab(isGradient ? 'gradient' : 'solid');
        setHexInput(getFillColor(fill));
      }
    }}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <button
                  className="size-7 rounded-md border border-border/60 shadow-sm transition-shadow hover:shadow-md"
                  style={{ background: getFillBackground(fill) }}
                />
              }
            />
          }
        />
        <TooltipContent>Fill</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="w-auto p-3">
        <div className="flex flex-col gap-3">
          {/* Tab buttons */}
          <div className="flex gap-1 rounded-lg bg-muted p-0.5">
            <button
              className={cn(
                'flex-1 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                tab === 'solid' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setTab('solid')}
            >
              Solid
            </button>
            <button
              className={cn(
                'flex-1 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                tab === 'gradient' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setTab('gradient')}
            >
              Gradient
            </button>
          </div>

          {tab === 'solid' ? (
            <>
              <Input
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                onBlur={handleHexSubmit}
                onKeyDown={(e) => { if (e.key === 'Enter') handleHexSubmit(); }}
                className="h-8 font-mono text-sm"
                placeholder="#000000"
              />
              <div className="grid grid-cols-6 gap-1.5">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    className={cn(
                      'flex size-7 items-center justify-center rounded-md border border-border/40 transition-transform hover:scale-110',
                      preset === '#ffffff' && 'border-border'
                    )}
                    style={{ background: preset }}
                    onClick={() => {
                      onSolidChange(preset);
                      setHexInput(preset);
                    }}
                  >
                    {!isGradient && solidColor.toLowerCase() === preset.toLowerCase() && (
                      <Check className={cn('size-3.5', preset === '#ffffff' || preset === '#d1d5db' || preset === '#9ca3af' ? 'text-gray-800' : 'text-white')} />
                    )}
                  </button>
                ))}
              </div>
            </>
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
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Verify the component works**

Temporarily import `FillPickerPopover` in `top-properties.tsx` ShapeTopProperties, replacing the fill color input + GradientPicker. Confirm both solid and gradient tabs work.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/fill-picker-popover.tsx
git commit -m "feat(ui): add FillPickerPopover with Solid/Gradient tabs"
```

---

### Task 3: Create PositionPopover

**Files:**
- Create: `src/components/editor/position-popover.tsx`

A popover with X/Y/W/H inputs and arrange controls (layer ordering). Triggered by a small icon button in the toolbar.

- [ ] **Step 1: Create the PositionPopover component**

Create `src/components/editor/position-popover.tsx`:

```tsx
import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Move,
} from 'lucide-react';
import type { Position, Size } from '@/lib/document/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useEditorStore } from '@/stores/editor-store';

interface PositionPopoverProps {
  elementId: string;
  position: Position;
  size: Size;
  onPositionChange: (position: Position) => void;
  onSizeChange: (size: Size) => void;
  showHeight?: boolean;
}

export function PositionPopover({
  elementId,
  position,
  size,
  onPositionChange,
  onSizeChange,
  showHeight = true,
}: PositionPopoverProps) {
  const { bringForward, sendBackward, bringToFront, sendToBack, pushHistory } =
    useEditorStore();

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button variant="ghost" size="icon-sm" className="rounded-md">
                  <Move className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent>Position & Size</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-56 p-3">
        <div className="flex flex-col gap-3">
          {/* Position */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Position</span>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">X</span>
                <Input
                  type="number"
                  value={Math.round(position.x)}
                  onChange={(e) => onPositionChange({ ...position, x: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">Y</span>
                <Input
                  type="number"
                  value={Math.round(position.y)}
                  onChange={(e) => onPositionChange({ ...position, y: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
            </div>
          </div>

          {/* Size */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Size</span>
            <div className={showHeight ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">W</span>
                <Input
                  type="number"
                  value={Math.round(size.width)}
                  onChange={(e) => onSizeChange({ ...size, width: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
              {showHeight && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase text-muted-foreground">H</span>
                  <Input
                    type="number"
                    value={Math.round(size.height)}
                    onChange={(e) => onSizeChange({ ...size, height: Number(e.target.value) })}
                    className="h-8 text-center text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Arrange */}
          <div className="flex flex-col gap-1.5">
            <div className="h-px bg-border" />
            <span className="text-xs font-medium text-muted-foreground">Arrange</span>
            <div className="flex gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); sendToBack(elementId); }}
                    >
                      <ChevronsDown className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Send to back</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); sendBackward(elementId); }}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Send backward</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); bringForward(elementId); }}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Bring forward</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); bringToFront(elementId); }}
                    >
                      <ChevronsUp className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Bring to front</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Verify the component works**

Temporarily add `<PositionPopover>` to an element toolbar and confirm the popover opens, inputs update values, and arrange buttons work.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/position-popover.tsx
git commit -m "feat(ui): add PositionPopover with X/Y/W/H inputs and arrange controls"
```

---

### Task 4: Rewrite top-properties.tsx with pill-group layout

**Files:**
- Rewrite: `src/components/editor/top-properties.tsx`

This is the main task — full rewrite using pill groups, the new sub-components, and the FontPicker.

- [ ] **Step 1: Rewrite top-properties.tsx**

Replace the full contents of `src/components/editor/top-properties.tsx` with:

```tsx
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Minus,
  Plus,
  RotateCw,
} from 'lucide-react';
import type { ImageElement, ShapeElement, TextElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FontPicker } from '@/components/ui/font-picker';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ColorPickerPopover } from './color-picker-popover';
import { FillPickerPopover } from './fill-picker-popover';
import { PositionPopover } from './position-popover';

/** Pill wrapper — soft muted container for a group of controls */
function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center gap-0.5 rounded-lg bg-muted p-0.5', className)}>
      {children}
    </div>
  );
}

/** Thin vertical divider between pill groups */
function Divider() {
  return <div className="h-4 w-px bg-border" />;
}

/** Toggle button inside a pill — active state pops out with bg-background + shadow */
function PillToggle({
  active,
  onClick,
  tooltip,
  children,
}: {
  active: boolean;
  onClick: () => void;
  tooltip: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            className={cn(
              'flex size-7 items-center justify-center rounded-md transition-all',
              active
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
            )}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export function TopProperties() {
  const { getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  if (selectedElements.length === 0) {
    return (
      <div className="flex h-[52px] items-center justify-center border-b bg-background">
        <span className="text-sm font-medium text-muted-foreground">
          Select an element to edit properties
        </span>
      </div>
    );
  }

  if (selectedElements.length > 1) {
    return (
      <div className="flex h-[52px] items-center justify-center border-b bg-background">
        <span className="text-sm font-medium text-muted-foreground">
          {selectedElements.length} elements selected
        </span>
      </div>
    );
  }

  const element = selectedElements[0];

  if (element.type === 'text') return <TextTopProperties element={element} />;
  if (element.type === 'shape') return <ShapeTopProperties element={element} />;
  if (element.type === 'image') return <ImageTopProperties element={element} />;

  return null;
}

function TextTopProperties({ element }: { element: TextElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const update = (updates: Partial<TextElement>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, updates);
  };

  return (
    <div className="flex h-[52px] items-center justify-center gap-3 border-b bg-background px-4">
      {/* Font Family */}
      <FontPicker
        value={element.style.fontFamily}
        onValueChange={(value) =>
          update({ style: { ...element.style, fontFamily: value } })
        }
      />

      <Divider />

      {/* Font Size */}
      <Pill>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground"
                onClick={() =>
                  update({ style: { ...element.style, fontSize: Math.max(8, element.style.fontSize - 2) } })
                }
              />
            }
          >
            <Minus className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>Decrease font size</TooltipContent>
        </Tooltip>
        <Input
          type="number"
          value={element.style.fontSize}
          onChange={(e) =>
            update({ style: { ...element.style, fontSize: Number(e.target.value) } })
          }
          className="h-7 w-12 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          min={8}
          max={200}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground"
                onClick={() =>
                  update({ style: { ...element.style, fontSize: Math.min(200, element.style.fontSize + 2) } })
                }
              />
            }
          >
            <Plus className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>Increase font size</TooltipContent>
        </Tooltip>
      </Pill>

      <Divider />

      {/* Bold */}
      <Pill>
        <PillToggle
          active={element.style.fontWeight >= 600}
          onClick={() =>
            update({
              style: { ...element.style, fontWeight: element.style.fontWeight >= 600 ? 400 : 700 },
            })
          }
          tooltip="Bold"
        >
          <Bold className="size-3.5" />
        </PillToggle>
      </Pill>

      <Divider />

      {/* Alignment */}
      <Pill>
        {([
          { value: 'left' as const, icon: AlignLeft, label: 'Align left' },
          { value: 'center' as const, icon: AlignCenter, label: 'Align center' },
          { value: 'right' as const, icon: AlignRight, label: 'Align right' },
        ]).map(({ value, icon: Icon, label }) => (
          <PillToggle
            key={value}
            active={element.style.align === value}
            onClick={() => update({ style: { ...element.style, align: value } })}
            tooltip={label}
          >
            <Icon className="size-3.5" />
          </PillToggle>
        ))}
      </Pill>

      <Divider />

      {/* Color */}
      <ColorPickerPopover
        color={element.style.color}
        onChange={(color) => update({ style: { ...element.style, color } })}
        tooltip="Text color"
      />

      <Divider />

      {/* Position Popover */}
      <PositionPopover
        elementId={element.id}
        position={element.position}
        size={element.size}
        onPositionChange={(position) => update({ position })}
        onSizeChange={(size) => update({ size })}
        showHeight={false}
      />
    </div>
  );
}

function ShapeTopProperties({ element }: { element: ShapeElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const update = (updates: Partial<ShapeElement>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, updates);
  };

  return (
    <div className="flex h-[52px] items-center justify-center gap-3 border-b bg-background px-4">
      {/* Fill */}
      <FillPickerPopover
        fill={element.style.fill}
        onSolidChange={(color) => update({ style: { ...element.style, fill: color } })}
        onGradientChange={(gradient) => update({ style: { ...element.style, fill: gradient } })}
      />

      <Divider />

      {/* Stroke Color */}
      <ColorPickerPopover
        color={element.style.stroke}
        onChange={(color) => update({ style: { ...element.style, stroke: color } })}
        tooltip="Stroke color"
      />

      <Divider />

      {/* Stroke Width */}
      <Pill>
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="px-2 text-xs text-muted-foreground" />
            }
          >
            Stroke
          </TooltipTrigger>
          <TooltipContent>Stroke width</TooltipContent>
        </Tooltip>
        <Input
          type="number"
          value={element.style.strokeWidth}
          onChange={(e) =>
            update({ style: { ...element.style, strokeWidth: Number(e.target.value) } })
          }
          className="h-7 w-12 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          min={0}
          max={20}
        />
      </Pill>

      <Divider />

      {/* Opacity */}
      <Pill>
        <span className="px-2 text-xs text-muted-foreground">Opacity</span>
        <Input
          type="number"
          value={Math.round(element.opacity * 100)}
          onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
          className="h-7 w-12 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          min={0}
          max={100}
        />
        <span className="pr-1.5 text-xs text-muted-foreground">%</span>
      </Pill>

      <Divider />

      {/* Position Popover */}
      <PositionPopover
        elementId={element.id}
        position={element.position}
        size={element.size}
        onPositionChange={(position) => update({ position })}
        onSizeChange={(size) => update({ size })}
      />
    </div>
  );
}

function ImageTopProperties({ element }: { element: ImageElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const update = (updates: Partial<ImageElement>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, updates);
  };

  return (
    <div className="flex h-[52px] items-center justify-center gap-3 border-b bg-background px-4">
      {/* Opacity */}
      <Pill>
        <span className="px-2 text-xs text-muted-foreground">Opacity</span>
        <Input
          type="number"
          value={Math.round(element.opacity * 100)}
          onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
          className="h-7 w-12 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          min={0}
          max={100}
        />
        <span className="pr-1.5 text-xs text-muted-foreground">%</span>
      </Pill>

      <Divider />

      {/* Rotation */}
      <Pill>
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="flex items-center px-2 text-muted-foreground" />
            }
          >
            <RotateCw className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent>Rotation</TooltipContent>
        </Tooltip>
        <Input
          type="number"
          value={Math.round(element.rotation)}
          onChange={(e) => update({ rotation: Number(e.target.value) })}
          className="h-7 w-12 border-none bg-transparent text-center text-sm font-medium shadow-none focus-visible:ring-0"
          min={0}
          max={360}
        />
        <span className="pr-1.5 text-xs text-muted-foreground">°</span>
      </Pill>

      <Divider />

      {/* Position Popover */}
      <PositionPopover
        elementId={element.id}
        position={element.position}
        size={element.size}
        onPositionChange={(position) => update({ position })}
        onSizeChange={(size) => update({ size })}
      />
    </div>
  );
}
```

- [ ] **Step 2: Run the dev server and verify all three element types**

```bash
npm run dev
```

Open the app. Test:
1. Select a text element — verify font picker, size ±, bold, alignment, color swatch, position popover all work
2. Select a shape — verify fill swatch (solid + gradient tabs), stroke swatch, stroke width, opacity, position popover
3. Select an image — verify opacity, rotation, position popover
4. Click empty canvas — verify "Select an element to edit properties" message
5. Multi-select — verify "{n} elements selected" message

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/top-properties.tsx
git commit -m "feat(ui): rewrite top properties bar with Canva-inspired pill groups"
```

---

### Task 5: Delete old gradient-picker.tsx and clean up imports

**Files:**
- Delete: `src/components/editor/gradient-picker.tsx`
- Modify: Any files that import from `gradient-picker.tsx`

- [ ] **Step 1: Check for remaining imports of gradient-picker**

```bash
grep -r "gradient-picker" src/ --include="*.tsx" --include="*.ts"
```

The only import should have been in the old `top-properties.tsx`, which was already removed in Task 4. If any other files import it, update them to import `GRADIENT_PRESETS` from `fill-picker-popover.tsx` instead.

- [ ] **Step 2: Delete gradient-picker.tsx**

```bash
rm src/components/editor/gradient-picker.tsx
```

- [ ] **Step 3: Run the dev server and verify nothing is broken**

```bash
npm run dev
```

Confirm the app loads without errors and shape fill picking still works.

- [ ] **Step 4: Commit**

```bash
git add -u
git commit -m "refactor: remove old gradient-picker, logic now in fill-picker-popover"
```

---

### Task 6: Visual Polish Pass

**Files:**
- Modify: `src/components/editor/top-properties.tsx`
- Modify: `src/components/editor/color-picker-popover.tsx`
- Modify: `src/components/editor/fill-picker-popover.tsx`
- Modify: `src/components/editor/position-popover.tsx`

This task is a manual visual review in the browser. Check spacing, alignment, hover states, and dark mode.

- [ ] **Step 1: Visual review checklist**

Open the app and check each item:
- [ ] Pill groups have consistent padding and rounded corners
- [ ] Active toggle states (bold, alignment) pop out clearly with shadow
- [ ] Color swatches show correct colors and open popovers smoothly
- [ ] Fill picker tabs switch cleanly between Solid and Gradient
- [ ] Position popover aligns well and inputs are usable
- [ ] Empty state message is centered and styled
- [ ] No visual overflow or clipping in the 52px toolbar height
- [ ] Tooltips appear on all icon buttons
- [ ] Font picker integrates visually with the pill style

- [ ] **Step 2: Fix any visual issues found**

Apply Tailwind class adjustments as needed based on the review.

- [ ] **Step 3: Commit**

```bash
git add -u
git commit -m "style(ui): polish top properties bar spacing, hover states, and alignment"
```
