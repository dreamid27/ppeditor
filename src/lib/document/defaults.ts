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

// Standard 16:9 slide dimensions (percentage-based internally)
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
    position: { x: 0.1, y: 0.1 },
    size: { width: 0.2, height: 0.2 },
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
    position: { x: 0.1, y: 0.1 },
    size: { width: 0.3, height: 0.1 },
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex: 0,
    style: {
      fontFamily: 'Figtree Variable',
      fontSize: 24,
      fontWeight: 400,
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
  const width = 0.3;
  const height = width / aspectRatio / SLIDE_ASPECT_RATIO;

  return {
    id: nanoid(),
    type: 'image',
    src,
    originalSize: { width: originalSize.width, height: originalSize.height },
    position: { x: 0.1, y: 0.1 },
    size: { width, height },
    rotation: 0,
    opacity: 1,
    locked: false,
    zIndex: 0,
    ...overrides,
  };
}
