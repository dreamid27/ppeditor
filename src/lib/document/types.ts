// src/lib/document/types.ts

export interface Position {
  x: number; // percentage 0-1
  y: number; // percentage 0-1
}

export interface Size {
  width: number;  // percentage 0-1
  height: number; // percentage 0-1
}

export type BackgroundType = 'solid' | 'image';

export interface SolidBackground {
  type: 'solid';
  color: string;
}

export interface ImageBackground {
  type: 'image';
  src: string;
}

export type Background = SolidBackground | ImageBackground;

export interface BaseElement {
  id: string;
  type: string;
  position: Position;
  size: Size;
  rotation: number;
  opacity: number;
  locked: boolean;
  zIndex: number;
}

export type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line';

export interface ShapeStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: ShapeType;
  style: ShapeStyle;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  style: TextStyle;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  originalSize: Size;
  crop?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

export type SlideElement = ShapeElement | TextElement | ImageElement;

export interface Slide {
  id: string;
  background: Background;
  elements: SlideElement[];
}

export interface PresentationMeta {
  createdAt: string;
  updatedAt: string;
  slideWidth: number;
  slideHeight: number;
}

export interface Presentation {
  id: string;
  title: string;
  slides: Slide[];
  meta: PresentationMeta;
}
