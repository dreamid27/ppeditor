// src/components/editor/slide-thumbnail.tsx

import { useEffect, useState } from 'react';
import { Stage, Layer, Rect, Text, Image as KonvaImage, Path } from 'react-konva';
import type { Slide, ShapeElement, TextElement, ImageElement } from '@/lib/document/types';

interface SlideThumbnailProps {
  slide: Slide;
  slideWidth: number;
  slideHeight: number;
  thumbWidth: number;
  thumbHeight: number;
}

export function SlideThumbnail({ slide, slideWidth, slideHeight, thumbWidth, thumbHeight }: SlideThumbnailProps) {
  const scaleX = thumbWidth / slideWidth;
  const scaleY = thumbHeight / slideHeight;

  // Build background fill props
  const bgFillProps: Record<string, unknown> = (() => {
    const bg = slide.background;
    if (bg.type === 'solid') return { fill: bg.color };
    if (bg.type === 'gradient') {
      const { angle, stops } = bg.gradient;
      const radians = (angle * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      const w = thumbWidth;
      const h = thumbHeight;
      const colorStops: (number | string)[] = [];
      for (const stop of stops) {
        colorStops.push(stop.position);
        const hex = stop.color.startsWith('#') ? stop.color.slice(1) : stop.color;
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        colorStops.push(`rgba(${r}, ${g}, ${b}, ${stop.opacity ?? 1})`);
      }
      return {
        fillLinearGradientStartPoint: { x: w / 2 - (cos * w) / 2, y: h / 2 - (sin * h) / 2 },
        fillLinearGradientEndPoint: { x: w / 2 + (cos * w) / 2, y: h / 2 + (sin * h) / 2 },
        fillLinearGradientColorStops: colorStops,
      };
    }
    return { fill: '#ffffff' };
  })();

  const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <Stage width={thumbWidth} height={thumbHeight} listening={false}>
      <Layer>
        <Rect x={0} y={0} width={thumbWidth} height={thumbHeight} {...bgFillProps} />
        {sortedElements.map((element) => {
          const x = element.position.x * scaleX;
          const y = element.position.y * scaleY;
          const w = element.size.width * scaleX;
          const h = element.size.height * scaleY;

          switch (element.type) {
            case 'shape': {
              const shape = element as ShapeElement;
              if (shape.shapeType === 'path' && shape.pathData && shape.viewBox) {
                const spx = w / (shape.viewBox.width || 1);
                const spy = h / (shape.viewBox.height || 1);
                const fill = typeof shape.style.fill === 'string' ? shape.style.fill : undefined;
                return (
                  <Path
                    key={element.id}
                    x={x + w / 2}
                    y={y + h / 2}
                    offsetX={w / 2 / spx}
                    offsetY={h / 2 / spy}
                    data={shape.pathData}
                    fill={fill}
                    scaleX={spx}
                    scaleY={spy}
                    rotation={element.rotation}
                    opacity={element.opacity}
                  />
                );
              }
              if (shape.shapeType === 'rectangle') {
                const fill = typeof shape.style.fill === 'string' ? shape.style.fill : undefined;
                return (
                  <Rect
                    key={element.id}
                    x={x + w / 2}
                    y={y + h / 2}
                    offsetX={w / 2}
                    offsetY={h / 2}
                    width={w}
                    height={h}
                    fill={fill}
                    rotation={element.rotation}
                    opacity={element.opacity}
                    cornerRadius={shape.style.cornerRadius || 0}
                  />
                );
              }
              return null;
            }
            case 'text': {
              const text = element as TextElement;
              return (
                <Text
                  key={element.id}
                  x={x}
                  y={y}
                  width={w}
                  text={text.content}
                  fontSize={text.style.fontSize * scaleY}
                  fontFamily={text.style.fontFamily}
                  fontStyle={[
                    text.style.fontStyle === 'italic' ? 'italic' : '',
                    text.style.fontWeight >= 600 ? 'bold' : '',
                  ].filter(Boolean).join(' ') || 'normal'}
                  textDecoration={text.style.textDecoration === 'underline' ? 'underline' : ''}
                  fill={text.style.color}
                  align={text.style.align}
                  rotation={element.rotation}
                  opacity={element.opacity}
                />
              );
            }
            case 'image': {
              return (
                <ThumbnailImage
                  key={element.id}
                  element={element as ImageElement}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                />
              );
            }
            default:
              return null;
          }
        })}
      </Layer>
    </Stage>
  );
}

function ThumbnailImage({ element, x, y, width, height }: {
  element: ImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new window.Image();
    img.src = element.src;
    img.onload = () => setImage(img);
  }, [element.src]);

  if (!image) return null;

  return (
    <KonvaImage
      image={image}
      x={x + width / 2}
      y={y + height / 2}
      width={width}
      height={height}
      offsetX={width / 2}
      offsetY={height / 2}
      rotation={element.rotation}
      opacity={element.opacity}
    />
  );
}
