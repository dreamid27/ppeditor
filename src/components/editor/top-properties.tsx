// src/components/editor/top-properties.tsx

import { useEditorStore } from '@/stores/editor-store';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Minus,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TextElement, ShapeElement, ImageElement, Fill } from '@/lib/document/types';
import { GradientPicker } from './gradient-picker';

/**
 * Get displayable color from Fill (handles gradients by returning first stop color)
 */
function getFillColor(fill: Fill): string {
  if (typeof fill === 'string') return fill;
  return fill.stops[0]?.color || '#000000';
}

const fonts = [
  'Figtree Variable',
  'Geist Variable',
  'Arial',
  'Helvetica',
  'Times New Roman',
  'Georgia',
  'Verdana',
];

function ArrangeButtons({ elementId }: { elementId: string }) {
  const { bringForward, sendBackward, bringToFront, sendToBack, pushHistory } =
    useEditorStore();

  return (
    <>
      <div className="h-6 w-px bg-border" />
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => {
            pushHistory();
            sendToBack(elementId);
          }}
          title="Send to back"
        >
          <ChevronsDown className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => {
            pushHistory();
            sendBackward(elementId);
          }}
          title="Send backward"
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => {
            pushHistory();
            bringForward(elementId);
          }}
          title="Bring forward"
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => {
            pushHistory();
            bringToFront(elementId);
          }}
          title="Bring to front"
        >
          <ChevronsUp className="h-4 w-4" />
        </Button>
      </div>
    </>
  );
}

export function TopProperties() {
  const { getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  if (selectedElements.length === 0) {
    return (
      <div className="flex h-12 items-center justify-center border-b bg-background">
        <span className="text-sm text-muted-foreground">
          Select an element to edit properties
        </span>
      </div>
    );
  }

  if (selectedElements.length > 1) {
    return (
      <div className="flex h-12 items-center justify-center border-b bg-background">
        <span className="text-sm text-muted-foreground">
          {selectedElements.length} elements selected
        </span>
      </div>
    );
  }

  const element = selectedElements[0];

  if (element.type === 'text') {
    return <TextTopProperties element={element as TextElement} />;
  }

  if (element.type === 'shape') {
    return <ShapeTopProperties element={element as ShapeElement} />;
  }

  if (element.type === 'image') {
    return <ImageTopProperties element={element as ImageElement} />;
  }

  return null;
}

function TextTopProperties({ element }: { element: TextElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<TextElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<TextElement>) => {
    pushHistory();
    handleChange(updates);
  };

  return (
    <div className="flex h-12 items-center justify-center gap-2 border-b bg-background px-4">
      {/* Font Family */}
      <Select
        value={element.style.fontFamily}
        onValueChange={(value) => {
          if (value) {
            handleChangeWithHistory({
              style: { ...element.style, fontFamily: value },
            });
          }
        }}
      >
        <SelectTrigger className="h-8 w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fonts.map((font) => (
            <SelectItem key={font} value={font}>
              <span style={{ fontFamily: font }}>{font.replace(' Variable', '')}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="h-6 w-px bg-border" />

      {/* Font Size */}
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() =>
            handleChangeWithHistory({
              style: { ...element.style, fontSize: Math.max(8, element.style.fontSize - 2) },
            })
          }
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Input
          type="number"
          value={element.style.fontSize}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, fontSize: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
          min={8}
          max={200}
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() =>
            handleChangeWithHistory({
              style: { ...element.style, fontSize: Math.min(200, element.style.fontSize + 2) },
            })
          }
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Bold */}
      <Button
        variant="ghost"
        size="icon"
        className={cn('h-8 w-8', element.style.fontWeight >= 600 && 'bg-accent')}
        onClick={() =>
          handleChangeWithHistory({
            style: {
              ...element.style,
              fontWeight: element.style.fontWeight >= 600 ? 400 : 700,
            },
          })
        }
      >
        <Bold className="h-4 w-4" />
      </Button>

      <div className="h-6 w-px bg-border" />

      {/* Alignment */}
      <div className="flex gap-0.5">
        {[
          { value: 'left', icon: AlignLeft },
          { value: 'center', icon: AlignCenter },
          { value: 'right', icon: AlignRight },
        ].map(({ value, icon: Icon }) => (
          <Button
            key={value}
            variant="ghost"
            size="icon"
            className={cn('h-8 w-8', element.style.align === value && 'bg-accent')}
            onClick={() =>
              handleChangeWithHistory({
                style: {
                  ...element.style,
                  align: value as 'left' | 'center' | 'right',
                },
              })
            }
          >
            <Icon className="h-4 w-4" />
          </Button>
        ))}
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Color */}
      <div className="flex items-center gap-1">
        <Input
          type="color"
          value={element.style.color}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, color: e.target.value },
            })
          }
          className="h-8 w-10 cursor-pointer p-1"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Position (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">X</span>
        <Input
          type="number"
          value={Math.round(element.position.x)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, x: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
        <span className="text-xs text-muted-foreground">Y</span>
        <Input
          type="number"
          value={Math.round(element.position.y)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, y: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Width (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">W</span>
        <Input
          type="number"
          value={Math.round(element.size.width)}
          onChange={(e) =>
            handleChangeWithHistory({
              size: { ...element.size, width: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <ArrangeButtons elementId={element.id} />
    </div>
  );
}

function ShapeTopProperties({ element }: { element: ShapeElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<ShapeElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<ShapeElement>) => {
    pushHistory();
    handleChange(updates);
  };

  return (
    <div className="flex h-12 items-center justify-center gap-2 border-b bg-background px-4">
      {/* Fill Color */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Fill</span>
        <Input
          type="color"
          value={getFillColor(element.style.fill)}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, fill: e.target.value },
            })
          }
          className="h-8 w-10 cursor-pointer p-1"
        />
        <GradientPicker element={element} />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Stroke Color */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Stroke</span>
        <Input
          type="color"
          value={element.style.stroke}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, stroke: e.target.value },
            })
          }
          className="h-8 w-10 cursor-pointer p-1"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Stroke Width */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Stroke W</span>
        <Input
          type="number"
          value={element.style.strokeWidth}
          onChange={(e) =>
            handleChangeWithHistory({
              style: { ...element.style, strokeWidth: Number(e.target.value) },
            })
          }
          className="h-8 w-14 text-center"
          min={0}
          max={20}
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Opacity */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Opacity</span>
        <Input
          type="number"
          value={Math.round(element.opacity * 100)}
          onChange={(e) =>
            handleChangeWithHistory({
              opacity: Number(e.target.value) / 100,
            })
          }
          className="h-8 w-14 text-center"
          min={0}
          max={100}
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Position (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">X</span>
        <Input
          type="number"
          value={Math.round(element.position.x)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, x: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
        <span className="text-xs text-muted-foreground">Y</span>
        <Input
          type="number"
          value={Math.round(element.position.y)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, y: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Size (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">W</span>
        <Input
          type="number"
          value={Math.round(element.size.width)}
          onChange={(e) =>
            handleChangeWithHistory({
              size: { ...element.size, width: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
        <span className="text-xs text-muted-foreground">H</span>
        <Input
          type="number"
          value={Math.round(element.size.height)}
          onChange={(e) =>
            handleChangeWithHistory({
              size: { ...element.size, height: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <ArrangeButtons elementId={element.id} />
    </div>
  );
}

function ImageTopProperties({ element }: { element: ImageElement }) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChangeWithHistory = (updates: Partial<ImageElement>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, updates);
  };

  return (
    <div className="flex h-12 items-center justify-center gap-2 border-b bg-background px-4">
      {/* Opacity */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Opacity</span>
        <Input
          type="number"
          value={Math.round(element.opacity * 100)}
          onChange={(e) =>
            handleChangeWithHistory({
              opacity: Number(e.target.value) / 100,
            })
          }
          className="h-8 w-14 text-center"
          min={0}
          max={100}
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Position (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">X</span>
        <Input
          type="number"
          value={Math.round(element.position.x)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, x: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
        <span className="text-xs text-muted-foreground">Y</span>
        <Input
          type="number"
          value={Math.round(element.position.y)}
          onChange={(e) =>
            handleChangeWithHistory({
              position: { ...element.position, y: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Size (in points) */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">W</span>
        <Input
          type="number"
          value={Math.round(element.size.width)}
          onChange={(e) =>
            handleChangeWithHistory({
              size: { ...element.size, width: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
        <span className="text-xs text-muted-foreground">H</span>
        <Input
          type="number"
          value={Math.round(element.size.height)}
          onChange={(e) =>
            handleChangeWithHistory({
              size: { ...element.size, height: Number(e.target.value) },
            })
          }
          className="h-8 w-16 text-center"
        />
      </div>

      <div className="h-6 w-px bg-border" />

      {/* Rotation */}
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Rotation</span>
        <Input
          type="number"
          value={Math.round(element.rotation)}
          onChange={(e) =>
            handleChangeWithHistory({
              rotation: Number(e.target.value),
            })
          }
          className="h-8 w-14 text-center"
          min={0}
          max={360}
        />
      </div>

      <ArrangeButtons elementId={element.id} />
    </div>
  );
}
