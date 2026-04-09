// src/lib/import/pptx-parser.ts

import { XMLParser } from 'fast-xml-parser';
import { EMU_PER_POINT } from './types';
import type { LinearGradient, GradientStop, Fill } from '@/lib/document/types';

// XML parser configured for OOXML
export const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false, // Keep text content as strings (prevents "01" → 1)
  isArray: (name) => {
    // Elements that can appear multiple times
    const arrayTags = ['sld', 'sp', 'pic', 'p', 'r', 'Relationship'];
    return arrayTags.includes(name);
  },
});

// XML parser that preserves element order (for slide parsing)
// This is needed to correctly determine z-order of elements
export const xmlParserOrdered = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  preserveOrder: true,
  parseTagValue: false, // Keep text content as strings (prevents "01" → 1)
});

/**
 * Convert EMUs to points
 * 914400 EMUs = 1 inch = 72 points
 */
export function emuToPoints(emu: number | string | undefined): number {
  if (emu === undefined) return 0;
  const value = typeof emu === 'string' ? parseInt(emu, 10) : emu;
  if (isNaN(value)) return 0;
  return value / EMU_PER_POINT;
}

/**
 * Convert OOXML color to hex
 * Handles: RGB hex (RRGGBB), scheme colors, etc.
 */
export function parseColor(colorNode: Record<string, unknown> | undefined): string {
  if (!colorNode) return '#000000';

  // Direct RGB value: <a:srgbClr val="FF0000"/>
  const srgbClr = colorNode['srgbClr'] as Record<string, string> | undefined;
  if (srgbClr?.['@_val']) {
    return `#${srgbClr['@_val']}`;
  }

  // Scheme color: <a:schemeClr val="tx1"/> - map to defaults
  const schemeClr = colorNode['schemeClr'] as Record<string, string> | undefined;
  if (schemeClr?.['@_val']) {
    const schemeMap: Record<string, string> = {
      tx1: '#000000', // Text 1
      tx2: '#44546A', // Text 2
      bg1: '#FFFFFF', // Background 1
      bg2: '#E7E6E6', // Background 2
      accent1: '#4472C4',
      accent2: '#ED7D31',
      accent3: '#A5A5A5',
      accent4: '#FFC000',
      accent5: '#5B9BD5',
      accent6: '#70AD47',
    };
    return schemeMap[schemeClr['@_val']] || '#000000';
  }

  return '#000000';
}

/**
 * Parse font size from OOXML (hundredths of a point)
 */
export function parseFontSize(sz: string | number | undefined): number {
  if (sz === undefined) return 18; // Default
  const value = typeof sz === 'string' ? parseInt(sz, 10) : sz;
  if (isNaN(value)) return 18;
  return value / 100;
}

/**
 * Parse text alignment
 */
export function parseAlignment(algn: string | undefined): 'left' | 'center' | 'right' {
  switch (algn) {
    case 'ctr': return 'center';
    case 'r': return 'right';
    case 'l':
    default: return 'left';
  }
}

/**
 * Ensure value is an array
 */
export function ensureArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Convert hex color + opacity to rgba string
 */
export function hexToRgba(hex: string, opacity: number): string {
  // Remove # if present
  const cleanHex = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Parse OOXML gradient fill to LinearGradient
 * Returns null for unsupported gradient types (radial, etc.)
 */
export function parseGradientFill(
  gradFill: Record<string, unknown> | undefined
): LinearGradient | null {
  if (!gradFill) return null;

  // Check for linear gradient
  const lin = gradFill.lin as Record<string, string> | undefined;
  if (!lin) {
    // Not a linear gradient (could be radial, path, etc.)
    return null;
  }

  // Parse angle: OOXML uses 60000ths of a degree
  const angValue = lin['@_ang'] || '0';
  const angle = parseInt(angValue, 10) / 60000;

  // Parse gradient stops
  const gsLst = gradFill.gsLst as Record<string, unknown> | undefined;
  if (!gsLst) return null;

  const gsArray = ensureArray(gsLst.gs) as Array<Record<string, unknown>>;
  if (gsArray.length === 0) return null;

  const stops: GradientStop[] = [];

  for (const gs of gsArray) {
    // Position: 1/1000ths of a percent
    const posValue = gs['@_pos'] as string | undefined;
    const position = posValue ? parseInt(posValue, 10) / 100000 : 0;

    // Color
    let color = '#000000';
    let opacity = 1;

    const srgbClr = gs.srgbClr as Record<string, unknown> | undefined;
    const schemeClr = gs.schemeClr as Record<string, unknown> | undefined;

    if (srgbClr) {
      color = `#${srgbClr['@_val'] || '000000'}`;
      // Check for alpha
      const alpha = srgbClr.alpha as Record<string, string> | undefined;
      if (alpha?.['@_val']) {
        opacity = parseInt(alpha['@_val'], 10) / 100000;
      }
    } else if (schemeClr) {
      // Use scheme color mapping
      color = parseColor({ schemeClr });
    }

    stops.push({ position, color, opacity });
  }

  // Sort stops by position
  stops.sort((a, b) => a.position - b.position);

  return {
    type: 'linear',
    angle,
    stops,
  };
}

/**
 * Parse alpha (opacity) from a color node's <a:alpha val="..."/> child.
 * Returns opacity as 0-1, or 1 if no alpha specified.
 */
export function parseAlpha(colorNode: Record<string, unknown> | undefined): number {
  if (!colorNode) return 1;

  // Check srgbClr for alpha child: <a:srgbClr val="..."><a:alpha val="20000"/></a:srgbClr>
  const srgbClr = colorNode['srgbClr'] as Record<string, unknown> | undefined;
  if (srgbClr) {
    const alpha = srgbClr['alpha'] as Record<string, string> | undefined;
    if (alpha?.['@_val']) {
      return parseInt(alpha['@_val'], 10) / 100000;
    }
  }

  // Check schemeClr for alpha child
  const schemeClr = colorNode['schemeClr'] as Record<string, unknown> | undefined;
  if (schemeClr) {
    const alpha = schemeClr['alpha'] as Record<string, string> | undefined;
    if (alpha?.['@_val']) {
      return parseInt(alpha['@_val'], 10) / 100000;
    }
  }

  return 1;
}

/**
 * Parse fill from shape properties
 * Checks gradient, solid, and noFill in order
 */
export function parseFill(spPr: Record<string, unknown> | undefined): Fill {
  if (!spPr) return 'transparent';

  // 1. Check for gradient fill
  if (spPr.gradFill) {
    const gradient = parseGradientFill(spPr.gradFill as Record<string, unknown>);
    if (gradient) return gradient;
    // Gradient parsing failed, fall back to first color or solid
  }

  // 2. Check for solid fill
  if (spPr.solidFill) {
    return parseColor(spPr.solidFill as Record<string, unknown>);
  }

  // 3. Check for no fill (explicit or implicit — no fill specified at all)
  // If none of solidFill, gradFill are present, the shape has no fill
  return 'transparent';
}

/**
 * Parse fill opacity from shape properties.
 * Returns opacity as 0-1.
 */
export function parseFillOpacity(spPr: Record<string, unknown> | undefined): number {
  if (!spPr) return 1;

  if (spPr.solidFill) {
    return parseAlpha(spPr.solidFill as Record<string, unknown>);
  }

  return 1;
}
