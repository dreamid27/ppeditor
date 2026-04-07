// src/lib/import/pptx-parser.ts

import { XMLParser } from 'fast-xml-parser';
import { EMU_PER_POINT } from './types';

// XML parser configured for OOXML
export const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  isArray: (name) => {
    // Elements that can appear multiple times
    const arrayTags = ['sld', 'sp', 'pic', 'p', 'r', 'Relationship'];
    return arrayTags.includes(name);
  },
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
