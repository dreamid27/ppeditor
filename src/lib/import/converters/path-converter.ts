// src/lib/import/converters/path-converter.ts

import { ensureArray } from '../pptx-parser';

export interface PathConversionResult {
  pathData: string;
  viewBox: { width: number; height: number };
}

interface OoxmlPoint {
  '@_x'?: string;
  '@_y'?: string;
}

interface OoxmlPathCommand {
  moveTo?: { pt: OoxmlPoint | OoxmlPoint[] };
  lnTo?: { pt: OoxmlPoint | OoxmlPoint[] };
  cubicBezTo?: { pt: OoxmlPoint | OoxmlPoint[] };
  quadBezTo?: { pt: OoxmlPoint | OoxmlPoint[] };
  close?: unknown;
}

interface OoxmlPath {
  '@_w'?: string;
  '@_h'?: string;
  moveTo?: OoxmlPathCommand['moveTo'] | OoxmlPathCommand['moveTo'][];
  lnTo?: OoxmlPathCommand['lnTo'] | OoxmlPathCommand['lnTo'][];
  cubicBezTo?: OoxmlPathCommand['cubicBezTo'] | OoxmlPathCommand['cubicBezTo'][];
  quadBezTo?: OoxmlPathCommand['quadBezTo'] | OoxmlPathCommand['quadBezTo'][];
  close?: unknown | unknown[];
}

interface OoxmlPathLst {
  path?: OoxmlPath | OoxmlPath[];
}

/**
 * Convert OOXML path commands to SVG path string
 */
export function convertOoxmlPathToSvg(
  pathLst: OoxmlPathLst | undefined
): PathConversionResult | null {
  if (!pathLst) return null;

  const paths = ensureArray(pathLst.path);
  if (paths.length === 0) return null;

  // Use first path only (limitation documented in spec)
  const path = paths[0];
  if (!path) return null;

  const viewBox = {
    width: parseInt(path['@_w'] || '1', 10),
    height: parseInt(path['@_h'] || '1', 10),
  };

  const pathData = convertPathToSvg(path);
  if (!pathData) return null;

  return { pathData, viewBox };
}

/**
 * Convert a single OOXML path element to SVG path data
 */
function convertPathToSvg(path: OoxmlPath): string | null {
  const commands: string[] = [];

  // Process all commands in document order
  // OOXML paths can have commands in any order, we need to iterate the raw object
  const rawPath = path as Record<string, unknown>;

  // Get all command types that exist in this path
  const commandTypes = ['moveTo', 'lnTo', 'cubicBezTo', 'quadBezTo', 'close'] as const;

  for (const cmdType of commandTypes) {
    const cmdData = rawPath[cmdType];
    if (cmdData === undefined) continue;

    const cmdArray = ensureArray(cmdData);
    for (const cmd of cmdArray) {
      const svgCmd = convertCommand(cmdType, cmd);
      if (svgCmd) {
        commands.push(svgCmd);
      }
    }
  }

  return commands.length > 0 ? commands.join(' ') : null;
}

/**
 * Convert a single OOXML command to SVG command string
 */
function convertCommand(
  type: 'moveTo' | 'lnTo' | 'cubicBezTo' | 'quadBezTo' | 'close',
  data: unknown
): string | null {
  if (type === 'close') {
    return 'Z';
  }

  const cmdData = data as { pt?: OoxmlPoint | OoxmlPoint[] };
  if (!cmdData.pt) return null;

  const points = ensureArray(cmdData.pt);

  switch (type) {
    case 'moveTo': {
      const pt = points[0];
      if (!pt) return null;
      return `M ${pt['@_x'] || 0} ${pt['@_y'] || 0}`;
    }
    case 'lnTo': {
      const pt = points[0];
      if (!pt) return null;
      return `L ${pt['@_x'] || 0} ${pt['@_y'] || 0}`;
    }
    case 'cubicBezTo': {
      if (points.length < 3) return null;
      const [p1, p2, p3] = points;
      return `C ${p1['@_x'] || 0} ${p1['@_y'] || 0} ${p2['@_x'] || 0} ${p2['@_y'] || 0} ${p3['@_x'] || 0} ${p3['@_y'] || 0}`;
    }
    case 'quadBezTo': {
      if (points.length < 2) return null;
      const [q1, q2] = points;
      return `Q ${q1['@_x'] || 0} ${q1['@_y'] || 0} ${q2['@_x'] || 0} ${q2['@_y'] || 0}`;
    }
    default:
      return null;
  }
}
