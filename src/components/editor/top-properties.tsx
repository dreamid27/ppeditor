import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Minus,
  Plus,
  RotateCw,
} from 'lucide-react';
import type { Background, ImageElement, ShapeElement, TextElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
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
  const { getSelectedElements, getCurrentSlide, currentSlideId, updateSlideBackground, pushHistory } = useEditorStore();
  const selectedElements = getSelectedElements();
  const currentSlide = getCurrentSlide();

  if (selectedElements.length === 0) {
    const bg = currentSlide?.background;
    const bgFill = bg?.type === 'solid' ? bg.color
      : bg?.type === 'gradient' ? bg.gradient
      : '#ffffff';

    const handleBgChange = (background: Background) => {
      pushHistory();
      updateSlideBackground(currentSlideId, background);
    };

    return (
      <div className="flex h-[52px] items-center justify-center gap-3 border-b bg-background px-4">
        <span className="text-sm text-muted-foreground">Slide</span>
        <Divider />
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Background</span>
          <FillPickerPopover
            fill={bgFill}
            onSolidChange={(color) => handleBgChange({ type: 'solid', color })}
            onGradientChange={(gradient) => handleBgChange({ type: 'gradient', gradient })}
          />
        </div>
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
      <div className="flex flex-col items-center gap-0.5">
        <FillPickerPopover
          fill={element.style.fill}
          onSolidChange={(color) => update({ style: { ...element.style, fill: color } })}
          onGradientChange={(gradient) => update({ style: { ...element.style, fill: gradient } })}
          allowTransparent
        />
        <span className="text-[10px] text-muted-foreground">Fill</span>
      </div>

      <Divider />

      {/* Stroke Color */}
      <div className="flex flex-col items-center gap-0.5">
        <ColorPickerPopover
          color={element.style.stroke}
          onChange={(color) => update({ style: { ...element.style, stroke: color } })}
          tooltip="Stroke color"
          allowTransparent
        />
        <span className="text-[10px] text-muted-foreground">Stroke</span>
      </div>

      <Divider />

      {/* Stroke Width */}
      <Pill>
        <span className="px-2 text-xs text-muted-foreground">Stroke</span>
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
        <span className="flex items-center px-2 text-muted-foreground">
          <RotateCw className="size-3.5" />
        </span>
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
