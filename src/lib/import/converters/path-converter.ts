// src/lib/import/converters/path-converter.ts

import { xmlParserOrdered } from '../pptx-parser';

export interface PathConversionResult {
  pathData: string;
  viewBox: { width: number; height: number };
}

// Type for preserveOrder parser output
type OrderedElement = {
  [key: string]: Array<OrderedElement> | string | Record<string, unknown> | undefined;
};

/**
 * Convert OOXML path commands to SVG path string.
 * Accepts the raw XML string of the <custGeom> element so we can parse it
 * with preserveOrder to maintain correct command sequence.
 */
export function convertOoxmlPathToSvg(
  custGeomXml: string
): PathConversionResult | null {
  if (!custGeomXml) return null;

  // Parse with ordered parser to preserve command sequence
  const ordered = xmlParserOrdered.parse(custGeomXml) as Array<OrderedElement>;

  // Navigate to pathLst -> path
  const pathLst = findChild(ordered, 'pathLst');
  if (!pathLst) return null;

  const pathChildren = pathLst as Array<OrderedElement>;
  const pathEl = findChildWithAttrs(pathChildren, 'path');
  if (!pathEl) return null;

  const { attrs, children } = pathEl;

  const viewBox = {
    width: parseInt(getAttr(attrs, 'w') || '1', 10),
    height: parseInt(getAttr(attrs, 'h') || '1', 10),
  };

  const pathData = convertOrderedPathToSvg(children);
  if (!pathData) return null;

  return { pathData, viewBox };
}

/**
 * Find a child element's content array in preserveOrder format
 */
function findChild(elements: Array<OrderedElement>, tagName: string): Array<OrderedElement> | null {
  for (const el of elements) {
    if (el[tagName] && Array.isArray(el[tagName])) {
      return el[tagName] as Array<OrderedElement>;
    }
    // Recurse into children
    for (const key of Object.keys(el)) {
      if (key === ':@') continue;
      const children = el[key];
      if (Array.isArray(children)) {
        const found = findChild(children as Array<OrderedElement>, tagName);
        if (found) return found;
      }
    }
  }
  return null;
}

/**
 * Find a child element with its attributes in preserveOrder format
 */
function findChildWithAttrs(
  elements: Array<OrderedElement>,
  tagName: string
): { attrs: Record<string, unknown>; children: Array<OrderedElement> } | null {
  for (const el of elements) {
    if (el[tagName] && Array.isArray(el[tagName])) {
      const attrs = (el[':@'] || {}) as Record<string, unknown>;
      return { attrs, children: el[tagName] as Array<OrderedElement> };
    }
  }
  return null;
}

function getAttr(attrs: Record<string, unknown>, name: string): string | undefined {
  return attrs[`@_${name}`] as string | undefined;
}

/**
 * Convert ordered path children to SVG path data, preserving command sequence
 */
function convertOrderedPathToSvg(children: Array<OrderedElement>): string | null {
  const commands: string[] = [];

  for (const child of children) {
    const keys = Object.keys(child).filter(k => k !== ':@');
    if (keys.length === 0) continue;
    const tagName = keys[0];

    if (tagName === 'moveTo') {
      const pts = getPoints(child[tagName] as Array<OrderedElement>);
      if (pts.length > 0) {
        commands.push(`M ${pts[0].x} ${pts[0].y}`);
      }
    } else if (tagName === 'lnTo') {
      const pts = getPoints(child[tagName] as Array<OrderedElement>);
      if (pts.length > 0) {
        commands.push(`L ${pts[0].x} ${pts[0].y}`);
      }
    } else if (tagName === 'cubicBezTo') {
      const pts = getPoints(child[tagName] as Array<OrderedElement>);
      if (pts.length >= 3) {
        commands.push(`C ${pts[0].x} ${pts[0].y} ${pts[1].x} ${pts[1].y} ${pts[2].x} ${pts[2].y}`);
      }
    } else if (tagName === 'quadBezTo') {
      const pts = getPoints(child[tagName] as Array<OrderedElement>);
      if (pts.length >= 2) {
        commands.push(`Q ${pts[0].x} ${pts[0].y} ${pts[1].x} ${pts[1].y}`);
      }
    } else if (tagName === 'close') {
      commands.push('Z');
    }
  }

  return commands.length > 0 ? commands.join(' ') : null;
}

/**
 * Extract points from ordered pt elements
 */
function getPoints(children: Array<OrderedElement>): Array<{ x: string; y: string }> {
  const points: Array<{ x: string; y: string }> = [];
  for (const child of children) {
    if (child.pt) {
      const attrs = (child[':@'] || {}) as Record<string, unknown>;
      points.push({
        x: (attrs['@_x'] as string) || '0',
        y: (attrs['@_y'] as string) || '0',
      });
    }
  }
  return points;
}
