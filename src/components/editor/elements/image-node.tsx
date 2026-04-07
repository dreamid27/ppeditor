// src/components/editor/elements/image-node.tsx

import { useRef, useEffect, useState } from 'react';
import { Image as KonvaImage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { ImageElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';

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

  // Convert percentage to pixels
  const x = element.position.x * stageWidth;
  const y = element.position.y * stageHeight;
  const width = element.size.width * stageWidth;
  const height = element.size.height * stageHeight;

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && transformerRef.current && imageRef.current) {
      transformerRef.current.nodes([imageRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, {
      position: {
        x: e.target.x() / stageWidth,
        y: e.target.y() / stageHeight,
      },
    });
  };

  const handleTransformEnd = () => {
    const node = imageRef.current;
    if (!node) return;

    pushHistory();

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    node.scaleX(1);
    node.scaleY(1);

    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / stageWidth,
        y: node.y() / stageHeight,
      },
      size: {
        width: (node.width() * scaleX) / stageWidth,
        height: (node.height() * scaleY) / stageHeight,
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
