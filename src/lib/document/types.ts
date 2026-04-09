// src/lib/document/types.ts

export interface Position {
  x: number; // percentage 0-1
  y: number; // percentage 0-1
}

export interface Size {
  width: number;  // percentage 0-1
  height: number; // percentage 0-1
}

export type BackgroundType = 'solid' | 'image' | 'gradient';

export interface SolidBackground {
  type: 'solid';
  color: string;
}

export interface ImageBackground {
  type: 'image';
  src: string;
}

export interface GradientBackground {
  type: 'gradient';
  gradient: LinearGradient;
}

export type Background = SolidBackground | ImageBackground | GradientBackground;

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

export type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line' | 'path';

export interface GradientStop {
  position: number;  // 0-1 (0% to 100%)
  color: string;     // hex color
  opacity?: number;  // 0-1, defaults to 1
}

export interface LinearGradient {
  type: 'linear';
  angle: number;     // degrees, 0 = left-to-right, 90 = top-to-bottom
  stops: GradientStop[];
}

export type Fill = string | LinearGradient;

export interface ShapeStyle {
  fill: Fill;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: ShapeType;
  style: ShapeStyle;
  pathData?: string;       // SVG path data for 'path' shapeType
  viewBox?: {              // Original coordinate system for path scaling
    width: number;
    height: number;
  };
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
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
