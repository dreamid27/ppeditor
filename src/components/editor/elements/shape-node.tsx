// src/components/editor/elements/shape-node.tsx

import { useRef, useEffect } from 'react';
import { Rect, Ellipse, RegularPolygon, Arrow, Line, Path, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { ShapeElement, Fill } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

interface ShapeNodeProps {
  element: ShapeElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

/**
 * Convert hex color + opacity to rgba string
 */
function hexToRgba(hex: string, opacity: number): string {
  const cleanHex = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Convert Fill to Konva fill props
 */
function getKonvaFillProps(
  fill: Fill,
  width: number,
  height: number
): Record<string, unknown> {
  if (typeof fill === 'string') {
    if (fill === 'transparent') return {};
    return { fill };
  }

  // Linear gradient
  const { angle, stops } = fill;
  const radians = (angle * Math.PI) / 180;

  // Calculate gradient endpoints based on angle
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  // Gradient line through center
  const startX = width / 2 - (cos * width) / 2;
  const startY = height / 2 - (sin * height) / 2;
  const endX = width / 2 + (cos * width) / 2;
  const endY = height / 2 + (sin * height) / 2;

  // Convert stops to Konva format: [pos, color, pos, color, ...]
  // Use RGBA to support per-stop opacity
  const colorStops: (number | string)[] = [];
  for (const stop of stops) {
    colorStops.push(stop.position);
    const color = hexToRgba(stop.color, stop.opacity ?? 1);
    colorStops.push(color);
  }

  return {
    fillLinearGradientStartPoint: { x: startX, y: startY },
    fillLinearGradientEndPoint: { x: endX, y: endY },
    fillLinearGradientColorStops: colorStops,
  };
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

    // All shapes now use center-based positioning via offset
    // node.x()/y() is at center — subtract offset to get top-left
    const nodeW = e.target.width();
    const nodeH = e.target.height();
    const isCenterBased = element.shapeType === 'ellipse' || element.shapeType === 'triangle';
    const oX = isCenterBased ? nodeW / 2 : e.target.offsetX();
    const oY = isCenterBased ? nodeH / 2 : e.target.offsetY();

    updateElement(currentSlideId, element.id, {
      position: {
        x: (e.target.x() - oX) / scaleX,
        y: (e.target.y() - oY) / scaleY,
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

    const newWidth = node.width() * nodeScaleX;
    const newHeight = node.height() * nodeScaleY;

    // All shapes use center-based positioning — subtract offset to get top-left
    const isCenterBased = element.shapeType === 'ellipse' || element.shapeType === 'triangle';
    const oX = isCenterBased ? newWidth / 2 : newWidth / 2;
    const oY = isCenterBased ? newHeight / 2 : newHeight / 2;

    if (!isCenterBased) {
      node.offsetX(newWidth / 2);
      node.offsetY(newHeight / 2);
    }

    updateElement(currentSlideId, element.id, {
      position: {
        x: (node.x() - oX) / scaleX,
        y: (node.y() - oY) / scaleY,
      },
      size: {
        width: newWidth / scaleX,
        height: newHeight / scaleY,
      },
      rotation: node.rotation(),
    });
  };

  // Get fill props (handles solid colors and gradients)
  // For path shapes, gradient endpoints must be in viewBox coordinate space
  // since the path is drawn in viewBox coords then scaled via scaleX/scaleY
  const gradientWidth = element.shapeType === 'path' && element.viewBox
    ? element.viewBox.width
    : width;
  const gradientHeight = element.shapeType === 'path' && element.viewBox
    ? element.viewBox.height
    : height;
  const fillProps = getKonvaFillProps(element.style.fill, gradientWidth, gradientHeight);

  // Use center-based rotation for rectangle and path shapes (PPTX rotates around center)
  const useCenterRotation = element.shapeType === 'rectangle' || element.shapeType === 'path'
    || element.shapeType === 'arrow' || element.shapeType === 'line';

  const commonProps = {
    ref: shapeRef as any,
    x: useCenterRotation ? x + width / 2 : x,
    y: useCenterRotation ? y + height / 2 : y,
    offsetX: useCenterRotation ? width / 2 : 0,
    offsetY: useCenterRotation ? height / 2 : 0,
    rotation: element.rotation,
    opacity: element.opacity,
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
            {...fillProps}
            width={width}
            height={height}
            cornerRadius={element.style.cornerRadius || 0}
          />
        );
      case 'ellipse':
        return (
          <Ellipse
            {...commonProps}
            {...fillProps}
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
            {...fillProps}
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
            {...fillProps}
            points={[0, height / 2, width, height / 2]}
            pointerLength={20}
            pointerWidth={20}
          />
        );
      case 'line':
        return (
          <Line
            {...commonProps}
            {...fillProps}
            points={[0, 0, width, height]}
          />
        );
      case 'path':
        // Scale factor to fit path's viewBox coordinates into element's pixel size
        const scalePathX = width / (element.viewBox?.width || 1);
        const scalePathY = height / (element.viewBox?.height || 1);
        // For paths, offset must be in viewBox coords (pre-scale), not pixel coords
        const viewBoxW = element.viewBox?.width || 1;
        const viewBoxH = element.viewBox?.height || 1;

        return (
          <Path
            {...commonProps}
            {...fillProps}
            offsetX={viewBoxW / 2}
            offsetY={viewBoxH / 2}
            data={element.pathData || ''}
            scaleX={scalePathX}
            scaleY={scalePathY}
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
