// src/components/editor/canvas.tsx

import { useEditorStore } from '@/stores/editor-store';

export function Canvas() {
  const { getCurrentSlide } = useEditorStore();
  const currentSlide = getCurrentSlide();

  return (
    <div className="flex flex-1 items-center justify-center bg-muted/50 p-8">
      <div
        className="aspect-video w-full max-w-4xl rounded-lg shadow-lg"
        style={{
          backgroundColor:
            currentSlide?.background.type === 'solid'
              ? currentSlide.background.color
              : '#ffffff',
        }}
      >
        {/* Konva Stage will go here */}
        <div className="flex h-full items-center justify-center text-muted-foreground">
          Canvas Area (Konva Stage)
        </div>
      </div>
    </div>
  );
}
