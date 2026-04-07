// src/components/properties/text-properties.tsx

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/stores/editor-store';
import type { TextElement } from '@/lib/document/types';
import { AlignLeft, AlignCenter, AlignRight, Bold } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TextPropertiesProps {
  element: TextElement;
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

export function TextProperties({ element }: TextPropertiesProps) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<TextElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<TextElement>) => {
    pushHistory();
    handleChange(updates);
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Position
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">X (%)</Label>
            <Input
              type="number"
              value={Math.round(element.position.x * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  position: {
                    ...element.position,
                    x: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={0}
              max={100}
            />
          </div>
          <div>
            <Label className="text-xs">Y (%)</Label>
            <Input
              type="number"
              value={Math.round(element.position.y * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  position: {
                    ...element.position,
                    y: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={0}
              max={100}
            />
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Size
        </h4>
        <div>
          <Label className="text-xs">Width (%)</Label>
          <Input
            type="number"
            value={Math.round(element.size.width * 100)}
            onChange={(e) =>
              handleChangeWithHistory({
                size: {
                  ...element.size,
                  width: Number(e.target.value) / 100,
                },
              })
            }
            className="h-8"
            min={1}
            max={100}
          />
        </div>
      </div>

      <div>
        <Label className="text-xs">Content</Label>
        <Input
          value={element.content}
          onChange={(e) =>
            handleChange({ content: e.target.value })
          }
          onBlur={() => pushHistory()}
          className="h-8"
        />
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Typography
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Font Family</Label>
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
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {fonts.map((font) => (
                  <SelectItem key={font} value={font}>
                    <span style={{ fontFamily: font }}>{font}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Font Size</Label>
              <Input
                type="number"
                value={element.style.fontSize}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, fontSize: Number(e.target.value) },
                  })
                }
                className="h-8"
                min={8}
                max={200}
              />
            </div>
            <div>
              <Label className="text-xs">Weight</Label>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  'h-8 w-full',
                  element.style.fontWeight >= 600 && 'bg-accent'
                )}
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
            </div>
          </div>

          <div>
            <Label className="text-xs">Alignment</Label>
            <div className="mt-1 flex gap-1">
              {[
                { value: 'left', icon: AlignLeft },
                { value: 'center', icon: AlignCenter },
                { value: 'right', icon: AlignRight },
              ].map(({ value, icon: Icon }) => (
                <Button
                  key={value}
                  variant="outline"
                  size="sm"
                  className={cn(
                    'h-8 flex-1',
                    element.style.align === value && 'bg-accent'
                  )}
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
          </div>

          <div>
            <Label className="text-xs">Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={element.style.color}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, color: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={element.style.color}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, color: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Line Height</Label>
            <Slider
              value={[element.style.lineHeight * 100]}
              onValueChange={(value) => {
                const newValue = Array.isArray(value) ? value[0] : value;
                handleChange({
                  style: { ...element.style, lineHeight: newValue / 100 },
                });
              }}
              onValueCommitted={() => pushHistory()}
              min={100}
              max={300}
              step={10}
              className="mt-2"
            />
          </div>
        </div>
      </div>

      <div>
        <Label className="text-xs">Opacity</Label>
        <Slider
          value={[element.opacity * 100]}
          onValueChange={(value) => {
            const newValue = Array.isArray(value) ? value[0] : value;
            handleChange({ opacity: newValue / 100 });
          }}
          onValueCommitted={() => pushHistory()}
          min={0}
          max={100}
          step={1}
          className="mt-2"
        />
      </div>
    </div>
  );
}
