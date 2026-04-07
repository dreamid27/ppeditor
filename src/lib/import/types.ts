// src/lib/import/types.ts

import type { Presentation } from '@/lib/document/types';

export type ImportWarningType =
  | 'unsupported_element'
  | 'unsupported_shape'
  | 'missing_image'
  | 'parse_error';

export interface ImportWarning {
  slideIndex: number;
  type: ImportWarningType;
  message: string;
  elementType?: string; // e.g., "table", "chart", "SmartArt"
}

export interface ImportResult {
  presentation: Presentation;
  warnings: ImportWarning[];
}

export interface ParsedSlide {
  background?: string;
  elements: ParsedElement[];
}

export interface ParsedElement {
  type: 'text' | 'shape' | 'image' | 'unknown';
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  data: Record<string, unknown>;
}

// EMU conversion constant: 914400 EMUs = 1 inch = 72 points
export const EMU_PER_POINT = 12700;
