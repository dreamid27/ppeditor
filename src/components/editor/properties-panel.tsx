// src/components/editor/properties-panel.tsx

import { useEditorStore } from '@/stores/editor-store';
import { ShapeProperties } from '@/components/properties/shape-properties';
import { TextProperties } from '@/components/properties/text-properties';
import { ImageProperties } from '@/components/properties/image-properties';
import { ArrangeControls } from '@/components/properties/arrange-controls';
import type { ShapeElement, TextElement, ImageElement } from '@/lib/document/types';

export function PropertiesPanel() {
  const { getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  const renderProperties = () => {
    if (selectedElements.length === 0) {
      return (
        <p className="text-sm text-muted-foreground">
          Select an element to edit its properties
        </p>
      );
    }

    if (selectedElements.length > 1) {
      return (
        <p className="text-sm text-muted-foreground">
          {selectedElements.length} elements selected
        </p>
      );
    }

    const element = selectedElements[0];

    const elementProperties = (() => {
      switch (element.type) {
        case 'shape':
          return <ShapeProperties element={element as ShapeElement} />;
        case 'text':
          return <TextProperties element={element as TextElement} />;
        case 'image':
          return <ImageProperties element={element as ImageElement} />;
        default:
          return null;
      }
    })();

    return (
      <div className="space-y-4">
        {elementProperties}
        <div className="border-t pt-4">
          <ArrangeControls elementId={element.id} />
        </div>
      </div>
    );
  };

  return (
    <div className="w-64 overflow-y-auto border-l bg-background p-4">
      <h3 className="mb-4 text-sm font-medium">Properties</h3>
      {renderProperties()}
    </div>
  );
}
