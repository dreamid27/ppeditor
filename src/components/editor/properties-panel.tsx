// src/components/editor/properties-panel.tsx

import { useEditorStore } from '@/stores/editor-store';

export function PropertiesPanel() {
  const { selectedElementIds, getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  return (
    <div className="w-64 border-l bg-background p-4">
      <h3 className="mb-4 text-sm font-medium">Properties</h3>
      {selectedElementIds.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Select an element to edit its properties
        </p>
      ) : (
        <div className="text-sm">
          {selectedElements.length} element(s) selected
        </div>
      )}
    </div>
  );
}
