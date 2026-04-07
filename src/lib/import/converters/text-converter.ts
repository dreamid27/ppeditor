// src/lib/import/converters/text-converter.ts

import type { TextElement, TextStyle } from '@/lib/document/types';
import {
  emuToPoints,
  parseColor,
  parseFontSize,
  parseAlignment,
  ensureArray,
} from '../pptx-parser';
import { v4 as uuidv4 } from 'uuid';

interface TextRunProps {
  '@_sz'?: string;
  '@_b'?: string;
  '@_i'?: string;
  latin?: { '@_typeface'?: string };
  solidFill?: Record<string, unknown>;
}

interface TextRun {
  rPr?: TextRunProps;
  t?: string;
}

interface TextParagraph {
  pPr?: { '@_algn'?: string };
  r?: TextRun | TextRun[];
}

interface ShapeProps {
  off?: { '@_x'?: string; '@_y'?: string };
  ext?: { '@_cx'?: string; '@_cy'?: string };
}

interface TextBody {
  p?: TextParagraph | TextParagraph[];
}

interface ShapeNode {
  spPr?: { xfrm?: ShapeProps };
  txBody?: TextBody;
}

export function convertTextElement(
  shapeNode: ShapeNode,
  zIndex: number
): TextElement | null {
  const txBody = shapeNode.txBody;
  if (!txBody) return null;

  const paragraphs = ensureArray(txBody.p);
  if (paragraphs.length === 0) return null;

  // Extract text content from all paragraphs
  const textParts: string[] = [];
  let dominantStyle: Partial<TextStyle> = {};
  let hasSetStyle = false;

  for (const para of paragraphs) {
    const runs = ensureArray(para.r);
    for (const run of runs) {
      if (run.t) {
        textParts.push(run.t);
      }
      // Use first run's style as dominant style
      if (!hasSetStyle && run.rPr) {
        dominantStyle = extractTextStyle(run.rPr, para.pPr);
        hasSetStyle = true;
      }
    }
    // Add newline between paragraphs
    if (textParts.length > 0) {
      textParts.push('\n');
    }
  }

  // Remove trailing newline
  if (textParts[textParts.length - 1] === '\n') {
    textParts.pop();
  }

  const content = textParts.join('');
  if (!content.trim()) return null;

  // Get position and size
  const xfrm = shapeNode.spPr?.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']),
    y: emuToPoints(xfrm?.off?.['@_y']),
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']),
    height: emuToPoints(xfrm?.ext?.['@_cy']),
  };

  return {
    id: uuidv4(),
    type: 'text',
    position,
    size,
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex,
    content,
    style: {
      fontFamily: dominantStyle.fontFamily || 'Arial',
      fontSize: dominantStyle.fontSize || 18,
      fontWeight: dominantStyle.fontWeight || 400,
      color: dominantStyle.color || '#000000',
      align: dominantStyle.align || 'left',
      lineHeight: 1.2,
    },
  };
}

function extractTextStyle(
  rPr: TextRunProps,
  pPr?: { '@_algn'?: string }
): Partial<TextStyle> {
  return {
    fontSize: parseFontSize(rPr['@_sz']),
    fontWeight: rPr['@_b'] === '1' ? 700 : 400,
    fontFamily: rPr.latin?.['@_typeface'] || 'Arial',
    color: parseColor(rPr.solidFill),
    align: parseAlignment(pPr?.['@_algn']),
  };
}
