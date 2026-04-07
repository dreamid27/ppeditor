// src/components/properties/shape-properties.tsx

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { useEditorStore } from '@/stores/editor-store';
import type { ShapeElement, Fill } from '@/lib/document/types';

/**
 * Get displayable color from Fill (handles gradients by returning first stop color)
 */
function getFillColor(fill: Fill): string {
  if (typeof fill === 'string') return fill;
  return fill.stops[0]?.color || '#000000';
}

interface ShapePropertiesProps {
  element: ShapeElement;
}

export function ShapeProperties({ element }: ShapePropertiesProps) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<ShapeElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<ShapeElement>) => {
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
        <div className="grid grid-cols-2 gap-2">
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
          <div>
            <Label className="text-xs">Height (%)</Label>
            <Input
              type="number"
              value={Math.round(element.size.height * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  size: {
                    ...element.size,
                    height: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={1}
              max={100}
            />
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Style
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Fill Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={getFillColor(element.style.fill)}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, fill: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={getFillColor(element.style.fill)}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, fill: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Stroke Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={element.style.stroke}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, stroke: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={element.style.stroke}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, stroke: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Stroke Width</Label>
            <Slider
              value={[element.style.strokeWidth]}
              onValueChange={(value) => {
                const newValue = Array.isArray(value) ? value[0] : value;
                handleChange({
                  style: { ...element.style, strokeWidth: newValue },
                });
              }}
              onValueCommitted={() => pushHistory()}
              min={0}
              max={20}
              step={1}
              className="mt-2"
            />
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

          {element.shapeType === 'rectangle' && (
            <div>
              <Label className="text-xs">Corner Radius</Label>
              <Slider
                value={[element.style.cornerRadius || 0]}
                onValueChange={(value) => {
                  const newValue = Array.isArray(value) ? value[0] : value;
                  handleChange({
                    style: { ...element.style, cornerRadius: newValue },
                  });
                }}
                onValueCommitted={() => pushHistory()}
                min={0}
                max={50}
                step={1}
                className="mt-2"
              />
            </div>
          )}
        </div>
      </div>

      <div>
        <Label className="text-xs">Rotation</Label>
        <Input
          type="number"
          value={Math.round(element.rotation)}
          onChange={(e) =>
            handleChangeWithHistory({ rotation: Number(e.target.value) })
          }
          className="h-8"
          min={0}
          max={360}
        />
      </div>
    </div>
  );
}
