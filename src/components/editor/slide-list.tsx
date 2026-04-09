// src/components/editor/slide-list.tsx

import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/stores/editor-store';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SlideThumbnail } from './slide-thumbnail';

const THUMB_WIDTH = 144;
const THUMB_HEIGHT = 80;

export function SlideList() {
  const { presentation, currentSlideId, setCurrentSlide, addSlide } =
    useEditorStore();

  const slideWidth = presentation.meta.slideWidth;
  const slideHeight = presentation.meta.slideHeight;

  return (
    <div className="flex h-28 items-center gap-2 overflow-x-auto border-t bg-muted/30 px-4">
      {presentation.slides.map((slide, index) => (
        <button
          key={slide.id}
          onClick={() => setCurrentSlide(slide.id)}
          className={cn(
            'relative flex-shrink-0 rounded-md border-2 overflow-hidden transition-colors',
            currentSlideId === slide.id
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30'
          )}
        >
          <SlideThumbnail
            slide={slide}
            slideWidth={slideWidth}
            slideHeight={slideHeight}
            thumbWidth={THUMB_WIDTH}
            thumbHeight={THUMB_HEIGHT}
          />
          <span className="absolute bottom-1 left-1 text-xs text-muted-foreground">
            {index + 1}
          </span>
        </button>
      ))}
      <Button
        variant="outline"
        size="icon"
        className="h-20 w-36 flex-shrink-0"
        onClick={() => addSlide()}
      >
        <Plus className="h-5 w-5" />
      </Button>
    </div>
  );
}
