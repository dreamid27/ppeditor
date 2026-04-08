// src/lib/import/converters/shape-converter.ts

import type { ShapeElement, ShapeType, ShapeStyle } from '@/lib/document/types';
import { emuToPoints, parseColor, parseFill, parseFillOpacity } from '../pptx-parser';
import { convertOoxmlPathToSvg } from './path-converter';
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
    custGeom?: { pathLst?: unknown };
    solidFill?: FillProps;
    gradFill?: Record<string, unknown>;
    noFill?: unknown;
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
  zIndex: number,
  scaleX: number = 1,
  scaleY: number = 1,
  custGeomXml?: string
): ShapeConversionResult {
  const spPr = shapeNode.spPr;
  if (!spPr) {
    return { element: null, warning: null };
  }

  // Get position and size (common to all shapes)
  // Apply scale factors to normalize non-standard slide sizes to our coordinate system
  const xfrm = spPr.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']) * scaleX,
    y: emuToPoints(xfrm?.off?.['@_y']) * scaleY,
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']) * scaleX,
    height: emuToPoints(xfrm?.ext?.['@_cy']) * scaleY,
  };

  // Parse rotation (in 60000ths of a degree)
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }

  // Parse fill (handles gradient, solid, noFill) and fill opacity
  const fill = parseFill(spPr as Record<string, unknown>);
  const opacity = parseFillOpacity(spPr as Record<string, unknown>);

  // Parse stroke (scale uniformly using the average of scaleX/scaleY)
  const strokeWidth = spPr.ln?.['@_w']
    ? emuToPoints(spPr.ln['@_w']) * ((scaleX + scaleY) / 2)
    : 0;
  const strokeColor = parseColor(spPr.ln?.solidFill as Record<string, unknown> | undefined);

  const style: ShapeStyle = {
    fill,
    stroke: strokeColor,
    strokeWidth,
  };

  // Try preset geometry first
  const presetGeom = spPr.prstGeom?.['@_prst'];
  if (presetGeom) {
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

    return {
      element: {
        id: uuidv4(),
        type: 'shape',
        shapeType,
        position,
        size,
        rotation,
        opacity,
        locked: false,
        zIndex,
        style,
      },
      warning: null,
    };
  }

  // Try custom geometry
  const customGeom = spPr.custGeom;
  if (customGeom && custGeomXml) {
    const pathResult = convertOoxmlPathToSvg(custGeomXml);
    if (pathResult) {
      return {
        element: {
          id: uuidv4(),
          type: 'shape',
          shapeType: 'path',
          position,
          size,
          rotation,
          opacity,
          locked: false,
          zIndex,
          style,
          pathData: pathResult.pathData,
          viewBox: pathResult.viewBox,
        },
        warning: null,
      };
    }

    // Path conversion failed
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'unsupported_shape',
        message: 'Failed to parse custom geometry path',
      },
    };
  }

  // No geometry found
  return {
    element: null,
    warning: {
      slideIndex,
      type: 'unsupported_shape',
      message: 'Shape has no recognized geometry',
    },
  };
}
