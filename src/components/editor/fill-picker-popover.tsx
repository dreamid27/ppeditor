import { useRef, useState } from 'react';
import { Ban, Check } from 'lucide-react';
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
  if (fill === 'transparent') return 'transparent';
  if (typeof fill === 'string') return fill;
  return gradientToCss(fill);
}

function getFillColor(fill: Fill): string {
  if (fill === 'transparent') return '';
  if (typeof fill === 'string') return fill;
  return fill.stops[0]?.color || '#000000';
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
