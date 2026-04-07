import { useRef, useEffect, useState } from 'react';
import { Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { TextElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';

interface TextNodeProps {
  element: TextElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function TextNode({
  element,
  isSelected,
  stageWidth,
  stageHeight,
}: TextNodeProps) {
  const textRef = useRef<Konva.Text>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { currentSlideId, selectElements, updateElement, pushHistory } =
    useEditorStore();

  // Convert percentage to pixels
  const x = element.position.x * stageWidth;
  const y = element.position.y * stageHeight;
  const width = element.size.width * stageWidth;
  const fontSize = element.style.fontSize * (stageHeight / 1080); // Scale font size

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && !isEditing && transformerRef.current && textRef.current) {
      transformerRef.current.nodes([textRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, isEditing]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDblClick = () => {
    setIsEditing(true);
    const textNode = textRef.current;
    if (!textNode) return;

    const stage = textNode.getStage();
    if (!stage) return;

    // Hide text node while editing
    textNode.hide();

    // Get position relative to stage container
    const textPosition = textNode.absolutePosition();
    const stageContainer = stage.container();

    // Create textarea overlay
    const textarea = document.createElement('textarea');
    stageContainer.appendChild(textarea);

    textarea.value = element.content;
    textarea.style.position = 'absolute';
    textarea.style.top = `${textPosition.y}px`;
    textarea.style.left = `${textPosition.x}px`;
    textarea.style.width = `${width}px`;
    textarea.style.fontSize = `${fontSize}px`;
    textarea.style.fontFamily = element.style.fontFamily;
    textarea.style.fontWeight = String(element.style.fontWeight);
    textarea.style.color = element.style.color;
    textarea.style.textAlign = element.style.align;
    textarea.style.lineHeight = String(element.style.lineHeight);
    textarea.style.border = '2px solid #3b82f6';
    textarea.style.borderRadius = '4px';
    textarea.style.padding = '4px';
    textarea.style.margin = '0';
    textarea.style.overflow = 'hidden';
    textarea.style.background = 'transparent';
    textarea.style.outline = 'none';
    textarea.style.resize = 'none';
    textarea.style.transformOrigin = 'left top';
    textarea.style.transform = `rotate(${element.rotation}deg)`;

    textarea.focus();
    textarea.select();

    const handleBlur = () => {
      pushHistory();
      updateElement(currentSlideId, element.id, {
        content: textarea.value,
      });
      textarea.remove();
      textNode.show();
      setIsEditing(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        textarea.blur();
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        textarea.blur();
      }
    };

    textarea.addEventListener('blur', handleBlur);
    textarea.addEventListener('keydown', handleKeyDown);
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
    const node = textRef.current;
    if (!node) return;

    pushHistory();

    const scaleX = node.scaleX();

    node.scaleX(1);
    node.scaleY(1);

    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / stageWidth,
        y: node.y() / stageHeight,
      },
      size: {
        ...element.size,
        width: (node.width() * scaleX) / stageWidth,
      },
      rotation: node.rotation(),
    });
  };

  return (
    <>
      <Text
        ref={textRef}
        x={x}
        y={y}
        width={width}
        text={element.content}
        fontSize={fontSize}
        fontFamily={element.style.fontFamily}
        fontStyle={element.style.fontWeight >= 600 ? 'bold' : 'normal'}
        fill={element.style.color}
        align={element.style.align}
        lineHeight={element.style.lineHeight}
        rotation={element.rotation}
        opacity={element.opacity}
        draggable={!element.locked}
        onClick={handleSelect}
        onTap={handleSelect}
        onDblClick={handleDblClick}
        onDblTap={handleDblClick}
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
      {isSelected && !isEditing && (
        <Transformer
          ref={transformerRef}
          rotateEnabled={true}
          enabledAnchors={['middle-left', 'middle-right']}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 50) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
}
