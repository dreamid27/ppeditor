// src/components/editor/canvas.tsx

import { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { useEditorStore } from '@/stores/editor-store';
import { ShapeNode } from './elements/shape-node';
import { TextNode } from './elements/text-node';
import { ImageNode } from './elements/image-node';
import type Konva from 'konva';
import type { ShapeElement, TextElement, ImageElement } from '@/lib/document/types';

const CANVAS_PADDING = 48;

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const { getCurrentSlide, selectedElementIds, clearSelection } = useEditorStore();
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
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const backgroundColor =
    currentSlide?.background.type === 'solid'
      ? currentSlide.background.color
      : '#ffffff';

  // Sort elements by zIndex
  const sortedElements = [...(currentSlide?.elements || [])].sort(
    (a, b) => a.zIndex - b.zIndex
  );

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

            {/* Elements */}
            {sortedElements.map((element) => {
              const isSelected = selectedElementIds.includes(element.id);

              switch (element.type) {
                case 'shape':
                  return (
                    <ShapeNode
                      key={element.id}
                      element={element as ShapeElement}
                      isSelected={isSelected}
                      stageWidth={dimensions.width}
                      stageHeight={dimensions.height}
                    />
                  );
                case 'text':
                  return (
                    <TextNode
                      key={element.id}
                      element={element as TextElement}
                      isSelected={isSelected}
                      stageWidth={dimensions.width}
                      stageHeight={dimensions.height}
                    />
                  );
                case 'image':
                  return (
                    <ImageNode
                      key={element.id}
                      element={element as ImageElement}
                      isSelected={isSelected}
                      stageWidth={dimensions.width}
                      stageHeight={dimensions.height}
                    />
                  );
                default:
                  return null;
              }
            })}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
