// src/components/editor/elements/image-node.tsx

import { useRef, useEffect, useState } from 'react';
import { Image as KonvaImage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { ImageElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

interface ImageNodeProps {
  element: ImageElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function ImageNode({
  element,
  isSelected,
  stageWidth,
  stageHeight,
}: ImageNodeProps) {
  const imageRef = useRef<Konva.Image>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const { currentSlideId, selectElements, updateElement, pushHistory } =
    useEditorStore();

  // Load image
  useEffect(() => {
    const img = new window.Image();
    img.src = element.src;
    img.onload = () => setImage(img);
  }, [element.src]);

  // Scale factor: convert points to pixels
  const scaleX = stageWidth / SLIDE_WIDTH_PT;
  const scaleY = stageHeight / SLIDE_HEIGHT_PT;

  // Convert points to pixels
  const x = element.position.x * scaleX;
  const y = element.position.y * scaleY;
  const width = element.size.width * scaleX;
  const height = element.size.height * scaleY;

  // Attach transformer when selected (also re-run when image loads)
  useEffect(() => {
    if (isSelected && transformerRef.current && imageRef.current) {
      transformerRef.current.nodes([imageRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, image]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    pushHistory();
    // Convert pixels back to points
    updateElement(currentSlideId, element.id, {
      position: {
        x: e.target.x() / scaleX,
        y: e.target.y() / scaleY,
      },
    });
  };

  const handleTransformEnd = () => {
    const node = imageRef.current;
    if (!node) return;

    pushHistory();

    const nodeScaleX = node.scaleX();
    const nodeScaleY = node.scaleY();

    node.scaleX(1);
    node.scaleY(1);

    // Convert pixels back to points
    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / scaleX,
        y: node.y() / scaleY,
      },
      size: {
        width: (node.width() * nodeScaleX) / scaleX,
        height: (node.height() * nodeScaleY) / scaleY,
      },
      rotation: node.rotation(),
    });
  };

  if (!image) return null;

  return (
    <>
      <KonvaImage
        ref={imageRef}
        image={image}
        x={x}
        y={y}
        width={width}
        height={height}
        rotation={element.rotation}
        opacity={element.opacity}
        draggable={!element.locked}
        onClick={handleSelect}
        onTap={handleSelect}
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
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
