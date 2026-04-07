// src/components/editor/elements/shape-node.tsx

import { useRef, useEffect } from 'react';
import { Rect, Ellipse, RegularPolygon, Arrow, Line, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { ShapeElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

interface ShapeNodeProps {
  element: ShapeElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function ShapeNode({
  element,
  isSelected,
  stageWidth,
  stageHeight,
}: ShapeNodeProps) {
  const shapeRef = useRef<Konva.Shape>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const { currentSlideId, selectElements, updateElement, pushHistory } =
    useEditorStore();

  // Scale factor: convert points to pixels
  const scaleX = stageWidth / SLIDE_WIDTH_PT;
  const scaleY = stageHeight / SLIDE_HEIGHT_PT;

  // Convert points to pixels
  const x = element.position.x * scaleX;
  const y = element.position.y * scaleY;
  const width = element.size.width * scaleX;
  const height = element.size.height * scaleY;

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && transformerRef.current && shapeRef.current) {
      transformerRef.current.nodes([shapeRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    pushHistory();

    // Ellipse and triangle are center-positioned, need to offset back to top-left
    const isCenterBased = element.shapeType === 'ellipse' || element.shapeType === 'triangle';
    const offsetX = isCenterBased ? width / 2 : 0;
    const offsetY = isCenterBased ? height / 2 : 0;

    // Convert pixels back to points
    updateElement(currentSlideId, element.id, {
      position: {
        x: (e.target.x() - offsetX) / scaleX,
        y: (e.target.y() - offsetY) / scaleY,
      },
    });
  };

  const handleTransformEnd = () => {
    const node = shapeRef.current;
    if (!node) return;

    pushHistory();

    const nodeScaleX = node.scaleX();
    const nodeScaleY = node.scaleY();

    // Reset scale and apply to size
    node.scaleX(1);
    node.scaleY(1);

    // Ellipse and triangle are center-positioned, need to offset back to top-left
    const isCenterBased = element.shapeType === 'ellipse' || element.shapeType === 'triangle';
    const newWidth = node.width() * nodeScaleX;
    const newHeight = node.height() * nodeScaleY;
    const offsetX = isCenterBased ? newWidth / 2 : 0;
    const offsetY = isCenterBased ? newHeight / 2 : 0;

    // Convert pixels back to points
    updateElement(currentSlideId, element.id, {
      position: {
        x: (node.x() - offsetX) / scaleX,
        y: (node.y() - offsetY) / scaleY,
      },
      size: {
        width: newWidth / scaleX,
        height: newHeight / scaleY,
      },
      rotation: node.rotation(),
    });
  };

  const commonProps = {
    ref: shapeRef as any,
    x,
    y,
    rotation: element.rotation,
    opacity: element.opacity,
    fill: element.style.fill,
    stroke: element.style.stroke,
    strokeWidth: element.style.strokeWidth,
    draggable: !element.locked,
    onClick: handleSelect,
    onTap: handleSelect,
    onDragEnd: handleDragEnd,
    onTransformEnd: handleTransformEnd,
  };

  const renderShape = () => {
    switch (element.shapeType) {
      case 'rectangle':
        return (
          <Rect
            {...commonProps}
            width={width}
            height={height}
            cornerRadius={element.style.cornerRadius || 0}
          />
        );
      case 'ellipse':
        return (
          <Ellipse
            {...commonProps}
            x={x + width / 2}
            y={y + height / 2}
            radiusX={width / 2}
            radiusY={height / 2}
          />
        );
      case 'triangle':
        return (
          <RegularPolygon
            {...commonProps}
            x={x + width / 2}
            y={y + height / 2}
            sides={3}
            radius={Math.min(width, height) / 2}
          />
        );
      case 'arrow':
        return (
          <Arrow
            {...commonProps}
            points={[0, height / 2, width, height / 2]}
            pointerLength={20}
            pointerWidth={20}
          />
        );
      case 'line':
        return (
          <Line
            {...commonProps}
            points={[0, 0, width, height]}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      {renderShape()}
      {isSelected && (
        <Transformer
          ref={transformerRef}
          rotateEnabled={true}
          enabledAnchors={[
            'top-left',
            'top-right',
            'bottom-left',
            'bottom-right',
            'middle-left',
            'middle-right',
            'top-center',
            'bottom-center',
          ]}
          boundBoxFunc={(oldBox, newBox) => {
            // Limit minimum size
            if (newBox.width < 20 || newBox.height < 20) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
}
