import { useRef, useEffect, useState } from 'react';
import { Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { TextElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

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

  // Scale factor: convert points to pixels
  const scaleX = stageWidth / SLIDE_WIDTH_PT;
  const scaleY = stageHeight / SLIDE_HEIGHT_PT;

  // Convert points to pixels
  const x = element.position.x * scaleX;
  const y = element.position.y * scaleY;
  const width = element.size.width * scaleX;
  // Scale font size proportionally
  const fontSize = element.style.fontSize * scaleY;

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

    const stageContainer = stage.container();

    // Ensure container is positioned for absolute children
    stageContainer.style.position = 'relative';

    // Create contenteditable div overlay (like Canva)
    const editDiv = document.createElement('div');
    stageContainer.appendChild(editDiv);

    editDiv.contentEditable = 'true';
    editDiv.innerText = element.content;
    editDiv.style.position = 'absolute';
    // Use same x, y values as Konva Text for exact positioning
    editDiv.style.top = `${y}px`;
    editDiv.style.left = `${x}px`;
    editDiv.style.width = `${width}px`;
    editDiv.style.minHeight = `${fontSize * element.style.lineHeight}px`;
    editDiv.style.fontSize = `${fontSize}px`;
    editDiv.style.fontFamily = element.style.fontFamily;
    editDiv.style.fontWeight = String(element.style.fontWeight);
    editDiv.style.fontStyle = element.style.fontStyle || 'normal';
    editDiv.style.textDecoration = element.style.textDecoration === 'underline' ? 'underline' : 'none';
    editDiv.style.color = element.style.color;
    editDiv.style.textAlign = element.style.align;
    editDiv.style.lineHeight = String(element.style.lineHeight);
    editDiv.style.border = 'none';
    editDiv.style.padding = '0';
    editDiv.style.margin = '0';
    editDiv.style.overflow = 'visible';
    editDiv.style.background = 'transparent';
    editDiv.style.outline = 'none';
    editDiv.style.whiteSpace = 'pre-wrap';
    editDiv.style.wordWrap = 'break-word';
    editDiv.style.transformOrigin = 'left top';
    editDiv.style.transform = `rotate(${element.rotation}deg)`;
    editDiv.style.cursor = 'text';
    editDiv.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.5)';
    editDiv.style.borderRadius = '2px';

    editDiv.focus();

    // Select all text
    const range = document.createRange();
    range.selectNodeContents(editDiv);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const handleBlur = () => {
      pushHistory();
      updateElement(currentSlideId, element.id, {
        content: editDiv.innerText,
      });
      editDiv.remove();
      textNode.show();
      setIsEditing(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        editDiv.blur();
      }
      // Allow Enter for new lines, Ctrl/Cmd+Enter to finish
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        editDiv.blur();
      }
    };

    editDiv.addEventListener('blur', handleBlur);
    editDiv.addEventListener('keydown', handleKeyDown);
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
    const node = textRef.current;
    if (!node) return;

    pushHistory();

    const nodeScaleX = node.scaleX();

    node.scaleX(1);
    node.scaleY(1);

    // Convert pixels back to points
    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / scaleX,
        y: node.y() / scaleY,
      },
      size: {
        ...element.size,
        width: (node.width() * nodeScaleX) / scaleX,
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
        fontStyle={[
          element.style.fontStyle === 'italic' ? 'italic' : '',
          element.style.fontWeight >= 600 ? 'bold' : '',
        ].filter(Boolean).join(' ') || 'normal'}
        textDecoration={element.style.textDecoration === 'underline' ? 'underline' : ''}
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
