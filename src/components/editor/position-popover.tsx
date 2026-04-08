import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Move,
} from 'lucide-react';
import type { Position, Size } from '@/lib/document/types';
import { Button } from '@/components/ui/button';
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
import { useEditorStore } from '@/stores/editor-store';

interface PositionPopoverProps {
  elementId: string;
  position: Position;
  size: Size;
  onPositionChange: (position: Position) => void;
  onSizeChange: (size: Size) => void;
  showHeight?: boolean;
}

export function PositionPopover({
  elementId,
  position,
  size,
  onPositionChange,
  onSizeChange,
  showHeight = true,
}: PositionPopoverProps) {
  const { bringForward, sendBackward, bringToFront, sendToBack, pushHistory } =
    useEditorStore();

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button variant="ghost" size="icon-sm" className="rounded-md">
                  <Move className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent>Position & Size</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-56 p-3">
        <div className="flex flex-col gap-3">
          {/* Position */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Position</span>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">X</span>
                <Input
                  type="number"
                  value={Math.round(position.x)}
                  onChange={(e) => onPositionChange({ ...position, x: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">Y</span>
                <Input
                  type="number"
                  value={Math.round(position.y)}
                  onChange={(e) => onPositionChange({ ...position, y: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
            </div>
          </div>

          {/* Size */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Size</span>
            <div className={showHeight ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">W</span>
                <Input
                  type="number"
                  value={Math.round(size.width)}
                  onChange={(e) => onSizeChange({ ...size, width: Number(e.target.value) })}
                  className="h-8 text-center text-sm"
                />
              </div>
              {showHeight && (
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase text-muted-foreground">H</span>
                  <Input
                    type="number"
                    value={Math.round(size.height)}
                    onChange={(e) => onSizeChange({ ...size, height: Number(e.target.value) })}
                    className="h-8 text-center text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Arrange */}
          <div className="flex flex-col gap-1.5">
            <div className="h-px bg-border" />
            <span className="text-xs font-medium text-muted-foreground">Arrange</span>
            <div className="flex gap-1">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); sendToBack(elementId); }}
                    >
                      <ChevronsDown className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Send to back</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); sendBackward(elementId); }}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Send backward</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); bringForward(elementId); }}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Bring forward</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-md"
                      onClick={() => { pushHistory(); bringToFront(elementId); }}
                    >
                      <ChevronsUp className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>Bring to front</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
