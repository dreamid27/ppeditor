// src/lib/document/defaults.ts

import { nanoid } from 'nanoid';
import type {
  Presentation,
  Slide,
  ShapeElement,
  TextElement,
  ImageElement,
  Background,
  ShapeType,
} from './types';

// PPTX slide dimensions in points (1 inch = 72 points)
// Standard 16:9 slide: 10" × 5.625"
export const SLIDE_WIDTH_PT = 720; // 10 inches × 72
export const SLIDE_HEIGHT_PT = 405; // 5.625 inches × 72
export const SLIDE_ASPECT_RATIO = 16 / 9;
export const DEFAULT_SLIDE_WIDTH = 1920;
export const DEFAULT_SLIDE_HEIGHT = 1080;

export function createDefaultBackground(): Background {
  return {
    type: 'solid',
    color: '#ffffff',
  };
}

export function createDefaultSlide(): Slide {
  return {
    id: nanoid(),
    background: createDefaultBackground(),
    elements: [],
  };
}

export function createDefaultPresentation(): Presentation {
  return {
    id: nanoid(),
    title: 'Untitled Presentation',
    slides: [createDefaultSlide()],
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      slideWidth: DEFAULT_SLIDE_WIDTH,
      slideHeight: DEFAULT_SLIDE_HEIGHT,
    },
  };
}

export function createShapeElement(
  shapeType: ShapeType,
  overrides?: Partial<ShapeElement>
): ShapeElement {
  return {
    id: nanoid(),
    type: 'shape',
    shapeType,
    position: { x: 72, y: 40 }, // 72pt = 1", 40pt from top
    size: { width: 144, height: 81 }, // 144pt = 2", 81pt ≈ 1.125"
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex: 0,
    style: {
      fill: '#3b82f6',
      stroke: '#1e40af',
      strokeWidth: 2,
      cornerRadius: shapeType === 'rectangle' ? 8 : undefined,
    },
    ...overrides,
  };
}

export function createTextElement(
  content: string = 'Double-click to edit',
  overrides?: Partial<TextElement>
): TextElement {
  return {
    id: nanoid(),
    type: 'text',
    content,
    position: { x: 72, y: 40 }, // 72pt = 1", 40pt from top
    size: { width: 216, height: 40 }, // 216pt = 3", height auto
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex: 0,
    style: {
      fontFamily: 'Figtree Variable',
      fontSize: 24,
      fontWeight: 400,
      fontStyle: 'normal',
      textDecoration: 'none',
      color: '#1e293b',
      align: 'left',
      lineHeight: 1.5,
    },
    ...overrides,
  };
}

export function createImageElement(
  src: string,
  originalSize: { width: number; height: number },
  overrides?: Partial<ImageElement>
): ImageElement {
  const aspectRatio = originalSize.width / originalSize.height;
  const width = 216; // 216pt = 3"
  const height = width / aspectRatio;

  return {
    id: nanoid(),
    type: 'image',
    src,
    originalSize: { width: originalSize.width, height: originalSize.height },
    position: { x: 72, y: 40 }, // 72pt = 1", 40pt from top
    size: { width, height },
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex: 0,
    ...overrides,
  };
}
