// src/components/editor/toolbar.tsx

import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useEditorStore } from '@/stores/editor-store';
import { createShapeElement, createTextElement, createImageElement } from '@/lib/document/defaults';
import type { ShapeType } from '@/lib/document/types';
import {
  MousePointer2,
  Type,
  Square,
  Circle,
  Image,
  Triangle,
  ArrowRight,
  Minus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const shapes: { type: ShapeType; icon: React.ReactNode; label: string }[] = [
  { type: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle' },
  { type: 'ellipse', icon: <Circle className="h-4 w-4" />, label: 'Ellipse' },
  { type: 'triangle', icon: <Triangle className="h-4 w-4" />, label: 'Triangle' },
  { type: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow' },
  { type: 'line', icon: <Minus className="h-4 w-4" />, label: 'Line' },
];

export function Toolbar() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { tool, setTool, currentSlideId, addElement, pushHistory } =
    useEditorStore();

  const handleAddShape = (shapeType: ShapeType) => {
    pushHistory();
    const element = createShapeElement(shapeType);
    addElement(currentSlideId, element);
    setTool('select');
  };

  const handleAddText = () => {
    pushHistory();
    const element = createTextElement();
    addElement(currentSlideId, element);
    setTool('select');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;

      // Get image dimensions
      const img = new window.Image();
      img.onload = () => {
        pushHistory();
        const element = createImageElement(src, {
          width: img.width,
          height: img.height,
        });
        addElement(currentSlideId, element);
        setTool('select');
      };
      img.src = src;
    };
    reader.readAsDataURL(file);

    // Reset input
    e.target.value = '';
  };

  return (
    <div className="flex w-14 flex-col items-center gap-1 border-r bg-muted/30 py-2">
      {/* Select Tool */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'select' && 'bg-accent text-accent-foreground'
        )}
        onClick={() => setTool('select')}
        title="Select (V)"
      >
        <MousePointer2 className="h-5 w-5" />
      </Button>

      {/* Text Tool */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'text' && 'bg-accent text-accent-foreground'
        )}
        onClick={handleAddText}
        title="Text (T)"
      >
        <Type className="h-5 w-5" />
      </Button>

      {/* Shapes Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            'inline-flex h-10 w-10 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground',
            tool === 'shape' && 'bg-accent text-accent-foreground'
          )}
          title="Shapes"
        >
          <Square className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          {shapes.map((shape) => (
            <DropdownMenuItem
              key={shape.type}
              onClick={() => handleAddShape(shape.type)}
              className="gap-2"
            >
              {shape.icon}
              {shape.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'image' && 'bg-accent text-accent-foreground'
        )}
        onClick={() => fileInputRef.current?.click()}
        title="Image"
      >
        <Image className="h-5 w-5" />
      </Button>
    </div>
  );
}
