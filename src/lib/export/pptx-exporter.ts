// src/lib/export/pptx-exporter.ts

import PptxGenJS from 'pptxgenjs';
import type { Presentation, ShapeElement, TextElement, ImageElement, Fill, LinearGradient } from '@/lib/document/types';

// Convert points to inches (1 inch = 72 points)
function pointsToInches(points: number): number {
  return points / 72;
}

/**
 * Convert our Fill type to PptxGenJS fill options
 */
function getFillOptions(fill: Fill, transparency: number): PptxGenJS.ShapeFillProps | GradientFillProps {
  if (typeof fill === 'string') {
    // Solid color
    if (fill === 'transparent') {
      return { type: 'none' };
    }
    return {
      color: fill.replace('#', ''),
      transparency,
    };
  }

  // Linear gradient
  return convertGradientToFill(fill, transparency);
}

/**
 * Gradient fill options for PptxGenJS
 */
interface GradientFillProps {
  type: 'gradient';
  gradientType: 'linear';
  rotate?: number;
  stops: Array<{ position: number; color: string; transparency?: number }>;
}

/**
 * Convert LinearGradient to PptxGenJS gradient fill
 */
function convertGradientToFill(gradient: LinearGradient, transparency: number): GradientFillProps {
  // PptxGenJS gradient angles: 0 = left-to-right, 90 = top-to-bottom
  // Our angles use the same convention, so direct mapping works
  const rotationAngle = gradient.angle;

  // Convert our stops to PptxGenJS format
  // PptxGenJS expects: [{ position: 0-100, color: 'RRGGBB', transparency?: 0-100 }, ...]
  const colorStops = gradient.stops.map(stop => {
    const stopTransparency = stop.opacity !== undefined
      ? Math.round((1 - stop.opacity) * 100) // Convert opacity to transparency
      : transparency; // Fall back to element transparency

    return {
      position: Math.round(stop.position * 100), // 0-1 to 0-100
      color: stop.color.replace('#', ''),
      transparency: stopTransparency,
    };
  });

  return {
    type: 'gradient',
    gradientType: 'linear',
    rotate: rotationAngle,
    stops: colorStops,
  };
}


function addShapeToSlide(pptxSlide: PptxGenJS.Slide, element: ShapeElement): string | null {
  const x = pointsToInches(element.position.x);
  const y = pointsToInches(element.position.y);
  const w = pointsToInches(element.size.width);
  const h = pointsToInches(element.size.height);

  // Convert opacity (0-1) to transparency (0-100, where 100 = fully transparent)
  const transparency = Math.round((1 - element.opacity) * 100);

  // Get fill options (handles both solid colors and gradients)
  const fillOptions = getFillOptions(element.style.fill, transparency);

  const shapeOptions: PptxGenJS.ShapeProps = {
    x,
    y,
    w,
    h,
    // PptxGenJS supports gradients at runtime but types are incomplete
    fill: fillOptions as PptxGenJS.ShapeFillProps,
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
    case 'path':
      // PptxGenJS doesn't support arbitrary SVG paths
      // Export as a rectangle with the same fill as a fallback
      // TODO: Could rasterize to image for better fidelity
      console.warn('Path shape exported as rectangle (SVG paths not supported in PPTX export)');
      pptxSlide.addShape('rect', shapeOptions);
      return 'Path shape converted to rectangle (custom paths not supported)';
    default:
      return `Unknown shape type: ${element.shapeType}`;
  }

  return null;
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

export interface ExportResult {
  warnings: string[];
}

export async function exportToPptx(presentation: Presentation): Promise<ExportResult> {
  const pptx = new PptxGenJS();
  const warnings: string[] = [];

  pptx.title = presentation.title;
  pptx.layout = 'LAYOUT_16x9';

  for (let slideIndex = 0; slideIndex < presentation.slides.length; slideIndex++) {
    const slide = presentation.slides[slideIndex];
    const pptxSlide = pptx.addSlide();

    // Set background
    if (slide.background.type === 'solid') {
      pptxSlide.background = { color: slide.background.color.replace('#', '') };
    }

    // Sort elements by zIndex and add them
    const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

    for (const element of sortedElements) {
      switch (element.type) {
        case 'shape': {
          const warning = addShapeToSlide(pptxSlide, element as ShapeElement);
          if (warning) {
            warnings.push(`Slide ${slideIndex + 1}: ${warning}`);
          }
          break;
        }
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

  return { warnings };
}
