// src/lib/export/pptx-exporter.ts

import PptxGenJS from 'pptxgenjs';
import type { Presentation, ShapeElement, TextElement, ImageElement } from '@/lib/document/types';

const SLIDE_WIDTH = 10; // inches
const SLIDE_HEIGHT = 5.625; // 16:9 ratio

function toInches(percentage: number, dimension: 'width' | 'height'): number {
  return percentage * (dimension === 'width' ? SLIDE_WIDTH : SLIDE_HEIGHT);
}

function addShapeToSlide(pptxSlide: PptxGenJS.Slide, element: ShapeElement) {
  const x = toInches(element.position.x, 'width');
  const y = toInches(element.position.y, 'height');
  const w = toInches(element.size.width, 'width');
  const h = toInches(element.size.height, 'height');

  const shapeOptions: PptxGenJS.ShapeProps = {
    x,
    y,
    w,
    h,
    fill: { color: element.style.fill.replace('#', '') },
    line: {
      color: element.style.stroke.replace('#', ''),
      width: element.style.strokeWidth,
    },
    rotate: element.rotation,
  };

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
          width: element.style.strokeWidth,
        },
      });
      break;
    case 'arrow':
      pptxSlide.addShape('rightArrow', shapeOptions);
      break;
  }
}

function addTextToSlide(pptxSlide: PptxGenJS.Slide, element: TextElement) {
  const x = toInches(element.position.x, 'width');
  const y = toInches(element.position.y, 'height');
  const w = toInches(element.size.width, 'width');

  pptxSlide.addText(element.content, {
    x,
    y,
    w,
    fontSize: element.style.fontSize, // PptxGenJS uses points directly
    fontFace: element.style.fontFamily.replace(' Variable', ''),
    color: element.style.color.replace('#', ''),
    bold: element.style.fontWeight >= 600,
    align: element.style.align,
    rotate: element.rotation,
  });
}

function addImageToSlide(pptxSlide: PptxGenJS.Slide, element: ImageElement) {
  const x = toInches(element.position.x, 'width');
  const y = toInches(element.position.y, 'height');
  const w = toInches(element.size.width, 'width');
  const h = toInches(element.size.height, 'height');

  pptxSlide.addImage({
    data: element.src,
    x,
    y,
    w,
    h,
    rotate: element.rotation,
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
