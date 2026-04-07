// src/lib/import/converters/shape-converter.ts

import type { ShapeElement, ShapeType, ShapeStyle } from '@/lib/document/types';
import { emuToPoints, parseColor } from '../pptx-parser';
import type { ImportWarning } from '../types';
import { v4 as uuidv4 } from 'uuid';

// Map OOXML preset geometry to our ShapeType
const SHAPE_MAP: Record<string, ShapeType> = {
  rect: 'rectangle',
  roundRect: 'rectangle',
  ellipse: 'ellipse',
  triangle: 'triangle',
  rtTriangle: 'triangle',
  line: 'line',
  straightConnector1: 'line',
  rightArrow: 'arrow',
  leftArrow: 'arrow',
  upArrow: 'arrow',
  downArrow: 'arrow',
};

interface ShapeProps {
  off?: { '@_x'?: string; '@_y'?: string };
  ext?: { '@_cx'?: string; '@_cy'?: string };
  '@_rot'?: string;
}

interface FillProps {
  srgbClr?: { '@_val'?: string };
  schemeClr?: { '@_val'?: string };
}

interface LineProps {
  '@_w'?: string;
  solidFill?: FillProps;
}

interface ShapeNode {
  spPr?: {
    xfrm?: ShapeProps;
    prstGeom?: { '@_prst'?: string };
    solidFill?: FillProps;
    ln?: LineProps;
  };
}

export interface ShapeConversionResult {
  element: ShapeElement | null;
  warning: ImportWarning | null;
}

export function convertShapeElement(
  shapeNode: ShapeNode,
  slideIndex: number,
  zIndex: number
): ShapeConversionResult {
  const spPr = shapeNode.spPr;
  if (!spPr) {
    return { element: null, warning: null };
  }

  const presetGeom = spPr.prstGeom?.['@_prst'];
  if (!presetGeom) {
    return { element: null, warning: null };
  }

  const shapeType = SHAPE_MAP[presetGeom];
  if (!shapeType) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'unsupported_shape',
        message: `Unsupported shape type: ${presetGeom}`,
        elementType: presetGeom,
      },
    };
  }

  const xfrm = spPr.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']),
    y: emuToPoints(xfrm?.off?.['@_y']),
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']),
    height: emuToPoints(xfrm?.ext?.['@_cy']),
  };

  // Parse rotation (in 60000ths of a degree)
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }

  // Parse fill color
  const fillColor = parseColor(spPr.solidFill as Record<string, unknown> | undefined);

  // Parse stroke
  const strokeWidth = spPr.ln?.['@_w']
    ? emuToPoints(spPr.ln['@_w'])
    : 0;
  const strokeColor = parseColor(spPr.ln?.solidFill as Record<string, unknown> | undefined);

  const style: ShapeStyle = {
    fill: fillColor,
    stroke: strokeColor,
    strokeWidth,
  };

  return {
    element: {
      id: uuidv4(),
      type: 'shape',
      shapeType,
      position,
      size,
      rotation,
      opacity: 1,
      locked: false,
      zIndex,
      style,
    },
    warning: null,
  };
}
