// src/components/editor/canvas.tsx

import { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { useEditorStore } from '@/stores/editor-store';
import type Konva from 'konva';

const CANVAS_PADDING = 48;

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const { getCurrentSlide, clearSelection } = useEditorStore();
  const currentSlide = getCurrentSlide();

  // Calculate stage dimensions to fit container while maintaining 16:9
  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth - CANVAS_PADDING * 2;
      const containerHeight = containerRef.current.clientHeight - CANVAS_PADDING * 2;

      const aspectRatio = 16 / 9;
      let width = containerWidth;
      let height = width / aspectRatio;

      if (height > containerHeight) {
        height = containerHeight;
        width = height * aspectRatio;
      }

      setDimensions({ width, height });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    // Click on empty area clears selection
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const backgroundColor =
    currentSlide?.background.type === 'solid'
      ? currentSlide.background.color
      : '#ffffff';

  return (
    <div
      ref={containerRef}
      className="flex flex-1 items-center justify-center bg-muted/50"
    >
      <div className="rounded-lg shadow-lg">
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          onClick={handleStageClick}
          style={{ borderRadius: '0.5rem', overflow: 'hidden' }}
        >
          <Layer>
            {/* Background */}
            <Rect
              x={0}
              y={0}
              width={dimensions.width}
              height={dimensions.height}
              fill={backgroundColor}
              listening={false}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
