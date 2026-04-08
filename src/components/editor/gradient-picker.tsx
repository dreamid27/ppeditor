// src/components/editor/gradient-picker.tsx

import { useState } from 'react';
import { Blend } from 'lucide-react';
import type { LinearGradient, ShapeElement } from '@/lib/document/types';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useEditorStore } from '@/stores/editor-store';
import { cn } from '@/lib/utils';

export const GRADIENT_PRESETS: Array<{ name: string; gradient: LinearGradient }> = [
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

/**
 * Convert LinearGradient to CSS linear-gradient string for preview
 */
function gradientToCss(gradient: LinearGradient): string {
  const stops = gradient.stops
    .map((stop) => `${stop.color} ${stop.position * 100}%`)
    .join(', ');
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}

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
      <PopoverTrigger>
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
