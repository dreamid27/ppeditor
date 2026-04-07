// src/lib/export/pptx-exporter.ts

import PptxGenJS from 'pptxgenjs';
import type { Presentation, ShapeElement, TextElement, ImageElement, Fill } from '@/lib/document/types';

// Convert points to inches (1 inch = 72 points)
function pointsToInches(points: number): number {
  return points / 72;
}

/**
 * Get hex color from Fill (handles gradients by returning first stop color)
 */
function getFillColorHex(fill: Fill): string {
  if (typeof fill === 'string') {
    return fill.replace('#', '');
  }
  // For gradients, use first stop color
  const color = fill.stops[0]?.color || '#000000';
  return color.replace('#', '');
}

function addShapeToSlide(pptxSlide: PptxGenJS.Slide, element: ShapeElement) {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  // Convert opacity (0-1) to transparency (0-100, where 100 = fully transparent)
  const transparency = Math.round((1 - element.opacity) * 100);

  const shapeOptions: PptxGenJS.ShapeProps = {
    x,
    y,
    w,
    h,
    fill: {
      color: getFillColorHex(element.style.fill),
      transparency,
    },
    rotate: element.rotation,
  };

  // Only add line/stroke if strokeWidth > 0
  if (element.style.strokeWidth > 0) {
    shapeOptions.line = {
      color: element.style.stroke.replace('#', ''),
      width: element.style.strokeWidth,
      transparency,
    };
  }

  switch (element.shapeType) {
    case 'rectangle':
      pptxSlide.addShape('rect', shapeOptions);
      break;
    case 'ellipse':
      pptxSlide.addShape('ellipse', shapeOptions);
      break;
    case 'triangle':
      pptxSlide.addShape('triangle', shapeOptions);
      break;
    case 'line':
      pptxSlide.addShape('line', {
        x,
        y,
        w,
        h,
        line: {
          color: element.style.stroke.replace('#', ''),
          width: element.style.strokeWidth || 1,
          transparency,
        },
      });
      break;
    case 'arrow':
      pptxSlide.addShape('rightArrow', shapeOptions);
      break;
  }
}

function addTextToSlide(pptxSlide: PptxGenJS.Slide, element: TextElement) {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  pptxSlide.addText(element.content, {
    x,
    y,
    w,
    h,
    fontSize: element.style.fontSize, // PptxGenJS uses points directly
    fontFace: element.style.fontFamily.replace(' Variable', ''),
    color: element.style.color.replace('#', ''),
    bold: element.style.fontWeight >= 600,
    align: element.style.align,
    valign: 'top', // Align text to top of text box
    rotate: element.rotation,
    margin: 0, // Remove default padding
  });
}

function addImageToSlide(pptxSlide: PptxGenJS.Slide, element: ImageElement) {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  // Convert opacity (0-1) to transparency (0-100, where 100 = fully transparent)
  const transparency = Math.round((1 - element.opacity) * 100);

  pptxSlide.addImage({
    data: element.src,
    x,
    y,
    w,
    h,
    rotate: element.rotation,
    transparency,
  });
}

export async function exportToPptx(presentation: Presentation): Promise<void> {
  const pptx = new PptxGenJS();

  pptx.title = presentation.title;
  pptx.layout = 'LAYOUT_16x9';

  for (const slide of presentation.slides) {
    const pptxSlide = pptx.addSlide();

    // Set background
    if (slide.background.type === 'solid') {
      pptxSlide.background = { color: slide.background.color.replace('#', '') };
    }

    // Sort elements by zIndex and add them
    const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

    for (const element of sortedElements) {
      switch (element.type) {
        case 'shape':
          addShapeToSlide(pptxSlide, element as ShapeElement);
          break;
        case 'text':
          addTextToSlide(pptxSlide, element as TextElement);
          break;
        case 'image':
          addImageToSlide(pptxSlide, element as ImageElement);
          break;
      }
    }
  }

  await pptx.writeFile({ fileName: `${presentation.title}.pptx` });
}
