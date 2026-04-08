import { useRef, useState } from 'react';
import { Ban, Check } from 'lucide-react';
import type { Fill, GradientStop, LinearGradient } from '@/lib/document/types';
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
  if (fill === 'transparent') return 'transparent';
  if (typeof fill === 'string') return fill;
  return gradientToCss(fill);
}

function getFillColor(fill: Fill): string {
  if (fill === 'transparent') return '';
  if (typeof fill === 'string') return fill;
  return fill.stops[0]?.color || '#000000';
}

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
    const sorted = [...stops].sort((a, b) => a.position - b.position);
    let maxGap = 0;
    let gapIndex = 0;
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
    <div className="flex w-56 flex-col gap-3">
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

interface FillPickerPopoverProps {
  fill: Fill;
  onSolidChange: (color: string) => void;
  onGradientChange: (gradient: LinearGradient) => void;
  allowTransparent?: boolean;
}

export function FillPickerPopover({ fill, onSolidChange, onGradientChange, allowTransparent = false }: FillPickerPopoverProps) {
  const isGradient = typeof fill !== 'string';
  const isTransparent = fill === 'transparent';
  const [tab, setTab] = useState<'solid' | 'gradient'>(isGradient ? 'gradient' : 'solid');
  const [open, setOpen] = useState(false);
  const solidColor = getFillColor(fill);
  const [hexInput, setHexInput] = useState(solidColor);
  const nativeInputRef = useRef<HTMLInputElement>(null);

  const handleHexSubmit = () => {
    const hex = hexInput.startsWith('#') ? hexInput : `#${hexInput}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      onSolidChange(hex);
    } else {
      setHexInput(solidColor);
    }
  };

  const checkerboardStyle = {
    backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
    backgroundSize: '8px 8px',
    backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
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
                  style={isTransparent ? checkerboardStyle : { background: getFillBackground(fill) }}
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
              {/* Hex input with color preview */}
              <div className="flex items-center gap-2">
                <button
                  className="size-8 shrink-0 rounded-md border border-border/60 shadow-sm"
                  style={{ background: isTransparent ? '#ffffff' : (hexInput.match(/^#?[0-9a-fA-F]{6}$/) ? (hexInput.startsWith('#') ? hexInput : `#${hexInput}`) : solidColor) }}
                  onClick={() => nativeInputRef.current?.click()}
                  title="Open color picker"
                />
                <input
                  ref={nativeInputRef}
                  type="color"
                  value={isTransparent ? '#ffffff' : solidColor}
                  onChange={(e) => {
                    onSolidChange(e.target.value);
                    setHexInput(e.target.value);
                  }}
                  className="sr-only"
                />
                <Input
                  value={hexInput}
                  onChange={(e) => setHexInput(e.target.value)}
                  onBlur={handleHexSubmit}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleHexSubmit(); }}
                  className="h-8 font-mono text-sm"
                  placeholder="#000000"
                />
              </div>
              {/* Preset swatches */}
              <div className="grid grid-cols-6 gap-1.5">
                {allowTransparent && (
                  <button
                    className="flex size-7 items-center justify-center rounded-md border border-border transition-transform hover:scale-110"
                    style={checkerboardStyle}
                    onClick={() => {
                      onSolidChange('transparent');
                      setHexInput('');
                    }}
                    title="No fill"
                  >
                    {isTransparent && <Ban className="size-3.5 text-destructive" />}
                  </button>
                )}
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
                    {!isGradient && !isTransparent && solidColor.toLowerCase() === preset.toLowerCase() && (
                      <Check className={cn('size-3.5', preset === '#ffffff' || preset === '#d1d5db' || preset === '#9ca3af' ? 'text-gray-800' : 'text-white')} />
                    )}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <GradientEditor
              gradient={isGradient ? fill : { type: 'linear', angle: 90, stops: [{ position: 0, color: solidColor || '#000000' }, { position: 1, color: '#ffffff' }] }}
              onChange={onGradientChange}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
