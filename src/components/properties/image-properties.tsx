// src/components/properties/image-properties.tsx

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { useEditorStore } from '@/stores/editor-store';
import type { ImageElement } from '@/lib/document/types';

interface ImagePropertiesProps {
  element: ImageElement;
}

export function ImageProperties({ element }: ImagePropertiesProps) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<ImageElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<ImageElement>) => {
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

      <div className="pt-2 text-xs text-muted-foreground">
        Original: {element.originalSize.width} × {element.originalSize.height}px
      </div>
    </div>
  );
}
