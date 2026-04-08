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
