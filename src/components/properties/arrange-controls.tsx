// src/components/properties/arrange-controls.tsx

import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/stores/editor-store';
import {
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
} from 'lucide-react';

interface ArrangeControlsProps {
  elementId: string;
}

export function ArrangeControls({ elementId }: ArrangeControlsProps) {
  const { bringForward, sendBackward, bringToFront, sendToBack, pushHistory } =
    useEditorStore();

  const handleBringForward = () => {
    pushHistory();
    bringForward(elementId);
  };

  const handleSendBackward = () => {
    pushHistory();
    sendBackward(elementId);
  };

  const handleBringToFront = () => {
    pushHistory();
    bringToFront(elementId);
  };

  const handleSendToBack = () => {
    pushHistory();
    sendToBack(elementId);
  };

  return (
    <div>
      <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
        Arrange
      </h4>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleBringForward}
          className="h-8 gap-1.5 text-xs"
          title="Move element one layer up"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          Forward
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSendBackward}
          className="h-8 gap-1.5 text-xs"
          title="Move element one layer down"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          Backward
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleBringToFront}
          className="h-8 gap-1.5 text-xs"
          title="Move element to the top"
        >
          <ChevronsUp className="h-3.5 w-3.5" />
          To Front
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSendToBack}
          className="h-8 gap-1.5 text-xs"
          title="Move element to the bottom"
        >
          <ChevronsDown className="h-3.5 w-3.5" />
          To Back
        </Button>
      </div>
    </div>
  );
}
