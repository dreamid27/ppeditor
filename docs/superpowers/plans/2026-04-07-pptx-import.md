# PPTX Import Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable users to import .pptx files into the presentation editor, converting PowerPoint slides to the internal JSON format.

**Architecture:** Client-side parsing using JSZip to unzip PPTX files and fast-xml-parser to parse XML content. Converters transform OOXML elements to internal types. Home page gets import button + drag-drop zone.

**Tech Stack:** JSZip, fast-xml-parser, React, TypeScript

**Spec:** `docs/superpowers/specs/2026-04-07-pptx-import-design.md`

---

## File Structure

```
src/lib/import/
├── types.ts              # ImportResult, ImportWarning types
├── pptx-parser.ts        # XML parsing utilities, coordinate conversion
├── converters/
│   ├── text-converter.ts   # OOXML text → TextElement
│   ├── shape-converter.ts  # OOXML shapes → ShapeElement
│   └── image-converter.ts  # OOXML pictures → ImageElement
└── pptx-importer.ts      # Main orchestrator

src/components/ui/
└── toast.tsx             # Toast component for warnings (if not exists)

src/routes/
└── index.tsx             # Add import button + drag-drop zone
```

---

## Chunk 1: Dependencies and Types

### Task 1: Install Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install jszip and fast-xml-parser**

```bash
npm install jszip fast-xml-parser
```

- [ ] **Step 2: Install type definitions**

```bash
npm install -D @types/jszip
```

- [ ] **Step 3: Verify installation**

Run: `npm ls jszip fast-xml-parser`
Expected: Shows installed versions

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add jszip and fast-xml-parser dependencies"
```

---

### Task 2: Create Import Types

**Files:**
- Create: `src/lib/import/types.ts`

- [ ] **Step 1: Create types file**

```typescript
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/types.ts
git commit -m "feat(import): add import types and interfaces"
```

---

## Chunk 2: Coordinate Conversion and Parser Utilities

### Task 3: Create PPTX Parser Utilities

**Files:**
- Create: `src/lib/import/pptx-parser.ts`

- [ ] **Step 1: Create parser utilities**

```typescript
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/pptx-parser.ts
git commit -m "feat(import): add PPTX parser utilities"
```

---

## Chunk 3: Element Converters

### Task 4: Create Text Converter

**Files:**
- Create: `src/lib/import/converters/text-converter.ts`

- [ ] **Step 1: Create text converter**

```typescript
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/converters/text-converter.ts
git commit -m "feat(import): add text element converter"
```

---

### Task 5: Create Shape Converter

**Files:**
- Create: `src/lib/import/converters/shape-converter.ts`

- [ ] **Step 1: Create shape converter**

```typescript
// src/lib/import/converters/shape-converter.ts

import type { ShapeElement, ShapeType, ShapeStyle } from '@/lib/document/types';
import { emuToPoints, parseColor } from '../pptx-parser';
import type { ImportWarning } from '../types';
import { v4 as uuidv4 } from 'uuid';

// Map OOXML preset geometry to our ShapeType
const SHAPE_MAP: Record<string, ShapeType> = {
  rect: 'rectangle',
  roundRect: 'rectangle',
  ellipse: 'ellipse',
  triangle: 'triangle',
  rtTriangle: 'triangle',
  line: 'line',
  straightConnector1: 'line',
  rightArrow: 'arrow',
  leftArrow: 'arrow',
  upArrow: 'arrow',
  downArrow: 'arrow',
};

interface ShapeProps {
  off?: { '@_x'?: string; '@_y'?: string };
  ext?: { '@_cx'?: string; '@_cy'?: string };
  '@_rot'?: string;
}

interface FillProps {
  srgbClr?: { '@_val'?: string };
  schemeClr?: { '@_val'?: string };
}

interface LineProps {
  '@_w'?: string;
  solidFill?: FillProps;
}

interface ShapeNode {
  spPr?: {
    xfrm?: ShapeProps;
    prstGeom?: { '@_prst'?: string };
    solidFill?: FillProps;
    ln?: LineProps;
  };
}

export interface ShapeConversionResult {
  element: ShapeElement | null;
  warning: ImportWarning | null;
}

export function convertShapeElement(
  shapeNode: ShapeNode,
  slideIndex: number,
  zIndex: number
): ShapeConversionResult {
  const spPr = shapeNode.spPr;
  if (!spPr) {
    return { element: null, warning: null };
  }

  const presetGeom = spPr.prstGeom?.['@_prst'];
  if (!presetGeom) {
    return { element: null, warning: null };
  }

  const shapeType = SHAPE_MAP[presetGeom];
  if (!shapeType) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'unsupported_shape',
        message: `Unsupported shape type: ${presetGeom}`,
        elementType: presetGeom,
      },
    };
  }

  const xfrm = spPr.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']),
    y: emuToPoints(xfrm?.off?.['@_y']),
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']),
    height: emuToPoints(xfrm?.ext?.['@_cy']),
  };

  // Parse rotation (in 60000ths of a degree)
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }

  // Parse fill color
  const fillColor = parseColor(spPr.solidFill);

  // Parse stroke
  const strokeWidth = spPr.ln?.['@_w']
    ? emuToPoints(spPr.ln['@_w'])
    : 0;
  const strokeColor = parseColor(spPr.ln?.solidFill);

  const style: ShapeStyle = {
    fill: fillColor,
    stroke: strokeColor,
    strokeWidth,
  };

  return {
    element: {
      id: uuidv4(),
      type: 'shape',
      shapeType,
      position,
      size,
      rotation,
      opacity: 1,
      locked: false,
      zIndex,
      style,
    },
    warning: null,
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/converters/shape-converter.ts
git commit -m "feat(import): add shape element converter"
```

---

### Task 6: Create Image Converter

**Files:**
- Create: `src/lib/import/converters/image-converter.ts`

- [ ] **Step 1: Create image converter**

```typescript
// src/lib/import/converters/image-converter.ts

import type { ImageElement } from '@/lib/document/types';
import { emuToPoints } from '../pptx-parser';
import type { ImportWarning } from '../types';
import { v4 as uuidv4 } from 'uuid';
import type JSZip from 'jszip';

interface BlipFill {
  blip?: { '@_embed'?: string };
}

interface PicProps {
  off?: { '@_x'?: string; '@_y'?: string };
  ext?: { '@_cx'?: string; '@_cy'?: string };
  '@_rot'?: string;
}

interface PicNode {
  blipFill?: BlipFill;
  spPr?: { xfrm?: PicProps };
}

interface Relationship {
  '@_Id': string;
  '@_Target': string;
  '@_Type': string;
}

export interface ImageConversionResult {
  element: ImageElement | null;
  warning: ImportWarning | null;
}

export async function convertImageElement(
  picNode: PicNode,
  slideIndex: number,
  zIndex: number,
  relationships: Relationship[],
  zip: JSZip
): Promise<ImageConversionResult> {
  const embedId = picNode.blipFill?.blip?.['@_embed'];
  if (!embedId) {
    return { element: null, warning: null };
  }

  // Find the relationship to get the image path
  const rel = relationships.find((r) => r['@_Id'] === embedId);
  if (!rel) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'missing_image',
        message: `Could not find image reference: ${embedId}`,
      },
    };
  }

  // Get image path (relative to slide, e.g., "../media/image1.png")
  const imagePath = rel['@_Target'].replace('../', 'ppt/');

  // Read image from zip
  const imageFile = zip.file(imagePath);
  if (!imageFile) {
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'missing_image',
        message: `Image file not found: ${imagePath}`,
      },
    };
  }

  // Convert to base64 data URL
  const imageData = await imageFile.async('base64');
  const extension = imagePath.split('.').pop()?.toLowerCase() || 'png';
  const mimeType = extension === 'jpg' || extension === 'jpeg'
    ? 'image/jpeg'
    : `image/${extension}`;
  const src = `data:${mimeType};base64,${imageData}`;

  // Get position and size
  const xfrm = picNode.spPr?.xfrm;
  const position = {
    x: emuToPoints(xfrm?.off?.['@_x']),
    y: emuToPoints(xfrm?.off?.['@_y']),
  };
  const size = {
    width: emuToPoints(xfrm?.ext?.['@_cx']),
    height: emuToPoints(xfrm?.ext?.['@_cy']),
  };

  // Parse rotation
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }

  return {
    element: {
      id: uuidv4(),
      type: 'image',
      position,
      size,
      rotation,
      opacity: 1,
      locked: false,
      zIndex,
      src,
      originalSize: { ...size },
    },
    warning: null,
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/converters/image-converter.ts
git commit -m "feat(import): add image element converter"
```

---

## Chunk 4: Main Importer

### Task 7: Create PPTX Importer

**Files:**
- Create: `src/lib/import/pptx-importer.ts`

- [ ] **Step 1: Create main importer**

```typescript
// src/lib/import/pptx-importer.ts

import JSZip from 'jszip';
import type { Presentation, Slide, SlideElement } from '@/lib/document/types';
import type { ImportResult, ImportWarning } from './types';
import { xmlParser, emuToPoints, parseColor, ensureArray } from './pptx-parser';
import { convertTextElement } from './converters/text-converter';
import { convertShapeElement } from './converters/shape-converter';
import { convertImageElement } from './converters/image-converter';
import { v4 as uuidv4 } from 'uuid';
import { SLIDE_WIDTH_PT, SLIDE_HEIGHT_PT } from '@/lib/document/defaults';

interface SlideRelationship {
  '@_Id': string;
  '@_Target': string;
  '@_Type': string;
}

export async function importPptx(file: File): Promise<ImportResult> {
  const warnings: ImportWarning[] = [];

  // Load and unzip the PPTX file
  const arrayBuffer = await file.arrayBuffer();
  let zip: JSZip;

  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error("This doesn't appear to be a valid PPTX file");
  }

  // Read presentation.xml to get slide order
  const presentationXml = await zip.file('ppt/presentation.xml')?.async('string');
  if (!presentationXml) {
    throw new Error('Could not read presentation data');
  }

  const presentationData = xmlParser.parse(presentationXml);
  const presentation = presentationData.presentation;

  // Get presentation relationships to find slide files
  const presRelsXml = await zip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!presRelsXml) {
    throw new Error('Could not read presentation relationships');
  }

  const presRelsData = xmlParser.parse(presRelsXml);
  const relationships = ensureArray(presRelsData.Relationships?.Relationship) as SlideRelationship[];

  // Get slide IDs from presentation
  const sldIdLst = presentation.sldIdLst;
  const slideIds = ensureArray(sldIdLst?.sldId) as Array<{ '@_id': string; '@_rid': string }>;

  if (slideIds.length === 0) {
    throw new Error('This presentation has no slides');
  }

  // Parse each slide
  const slides: Slide[] = [];

  for (let i = 0; i < slideIds.length; i++) {
    const slideId = slideIds[i];
    const rel = relationships.find((r) => r['@_Id'] === slideId['@_rid']);
    if (!rel) continue;

    const slidePath = `ppt/${rel['@_Target'].replace('../', '')}`;
    const slideXml = await zip.file(slidePath)?.async('string');
    if (!slideXml) continue;

    const slideData = xmlParser.parse(slideXml);
    const slide = await parseSlide(slideData, i, slidePath, zip, warnings);
    slides.push(slide);
  }

  // Extract title from first slide or use filename
  const title = extractTitle(slides) || file.name.replace('.pptx', '');

  const result: Presentation = {
    id: uuidv4(),
    title,
    slides,
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      slideWidth: SLIDE_WIDTH_PT,
      slideHeight: SLIDE_HEIGHT_PT,
    },
  };

  return { presentation: result, warnings };
}

async function parseSlide(
  slideData: Record<string, unknown>,
  slideIndex: number,
  slidePath: string,
  zip: JSZip,
  warnings: ImportWarning[]
): Promise<Slide> {
  const elements: SlideElement[] = [];
  let zIndex = 0;

  // Get slide relationships for images
  const slideRelsPath = slidePath.replace('slides/', 'slides/_rels/') + '.rels';
  const slideRelsXml = await zip.file(slideRelsPath)?.async('string');
  const slideRels = slideRelsXml
    ? ensureArray(xmlParser.parse(slideRelsXml).Relationships?.Relationship)
    : [];

  const sld = slideData.sld as Record<string, unknown>;
  const cSld = sld?.cSld as Record<string, unknown>;
  const spTree = cSld?.spTree as Record<string, unknown>;

  if (!spTree) {
    return {
      id: uuidv4(),
      background: { type: 'solid', color: '#FFFFFF' },
      elements: [],
    };
  }

  // Parse shapes (includes text boxes)
  const shapes = ensureArray(spTree.sp);
  for (const shape of shapes) {
    // Check if it's a text element (has txBody)
    if (shape.txBody) {
      const textElement = convertTextElement(shape, zIndex++);
      if (textElement) {
        elements.push(textElement);
        continue;
      }
    }

    // Try as shape
    const { element, warning } = convertShapeElement(shape, slideIndex, zIndex++);
    if (element) {
      elements.push(element);
    }
    if (warning) {
      warnings.push(warning);
    }
  }

  // Parse pictures
  const pictures = ensureArray(spTree.pic);
  for (const pic of pictures) {
    const { element, warning } = await convertImageElement(
      pic,
      slideIndex,
      zIndex++,
      slideRels,
      zip
    );
    if (element) {
      elements.push(element);
    }
    if (warning) {
      warnings.push(warning);
    }
  }

  // Check for unsupported elements
  const graphicFrames = ensureArray(spTree.graphicFrame);
  for (const gf of graphicFrames) {
    const graphic = gf.graphic?.graphicData;
    let elementType = 'unknown';

    if (graphic?.tbl) elementType = 'table';
    else if (graphic?.chart) elementType = 'chart';
    else if (graphic?.dgm) elementType = 'SmartArt';

    warnings.push({
      slideIndex,
      type: 'unsupported_element',
      message: `Unsupported element: ${elementType}`,
      elementType,
    });
  }

  // Parse background
  const bgColor = parseSlideBackground(cSld);

  return {
    id: uuidv4(),
    background: { type: 'solid', color: bgColor },
    elements,
  };
}

function parseSlideBackground(cSld: Record<string, unknown>): string {
  const bg = cSld?.bg as Record<string, unknown>;
  if (!bg) return '#FFFFFF';

  const bgPr = bg.bgPr as Record<string, unknown>;
  if (bgPr?.solidFill) {
    return parseColor(bgPr.solidFill as Record<string, unknown>);
  }

  return '#FFFFFF';
}

function extractTitle(slides: Slide[]): string | null {
  // Try to find title from first slide's first text element
  const firstSlide = slides[0];
  if (!firstSlide) return null;

  const textElement = firstSlide.elements.find((e) => e.type === 'text');
  if (textElement && textElement.type === 'text') {
    const content = textElement.content.split('\n')[0].trim();
    if (content && content.length < 100) {
      return content;
    }
  }

  return null;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/import/pptx-importer.ts
git commit -m "feat(import): add main PPTX importer orchestrator"
```

---

## Chunk 5: UI Integration

### Task 8: Add Toast Component

**Files:**
- Create: `src/components/ui/toast.tsx` (if not exists)
- Create: `src/hooks/use-toast.ts`

- [ ] **Step 1: Check if toast exists**

Run: `ls src/components/ui/toast.tsx 2>/dev/null || echo "not found"`

If not found, continue. If exists, skip to Task 9.

- [ ] **Step 2: Create simple toast hook**

```typescript
// src/hooks/use-toast.ts

import { useState, useCallback } from 'react';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'warning' | 'error';
}

let toastId = 0;

const toastListeners: Set<(toasts: Toast[]) => void> = new Set();
let currentToasts: Toast[] = [];

function notifyListeners() {
  toastListeners.forEach((listener) => listener([...currentToasts]));
}

export function showToast(message: string, type: Toast['type'] = 'success') {
  const id = String(++toastId);
  currentToasts = [...currentToasts, { id, message, type }];
  notifyListeners();

  // Auto-dismiss after 5 seconds
  setTimeout(() => {
    currentToasts = currentToasts.filter((t) => t.id !== id);
    notifyListeners();
  }, 5000);
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>(currentToasts);

  useState(() => {
    toastListeners.add(setToasts);
    return () => {
      toastListeners.delete(setToasts);
    };
  });

  const dismiss = useCallback((id: string) => {
    currentToasts = currentToasts.filter((t) => t.id !== id);
    notifyListeners();
  }, []);

  return { toasts, dismiss };
}
```

- [ ] **Step 3: Create toast component**

```typescript
// src/components/ui/toast.tsx

import { useToast } from '@/hooks/use-toast';
import { X } from 'lucide-react';

export function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center gap-2 rounded-lg px-4 py-3 shadow-lg ${
            toast.type === 'success'
              ? 'bg-green-600 text-white'
              : toast.type === 'warning'
              ? 'bg-yellow-500 text-black'
              : 'bg-red-600 text-white'
          }`}
        >
          <span className="text-sm">{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            className="ml-2 rounded p-1 hover:bg-black/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/use-toast.ts src/components/ui/toast.tsx
git commit -m "feat(ui): add toast notification system"
```

---

### Task 9: Update Home Page with Import UI

**Files:**
- Modify: `src/routes/index.tsx`

- [ ] **Step 1: Read current home page**

Run: `head -100 src/routes/index.tsx`

- [ ] **Step 2: Add import functionality to home page**

Add these imports at the top:
```typescript
import { useRef, useState, useCallback } from 'react';
import { Upload } from 'lucide-react';
import { importPptx } from '@/lib/import/pptx-importer';
import { showToast } from '@/hooks/use-toast';
import { ToastContainer } from '@/components/ui/toast';
```

Add import handling inside the component:
```typescript
const fileInputRef = useRef<HTMLInputElement>(null);
const [isImporting, setIsImporting] = useState(false);
const [isDragOver, setIsDragOver] = useState(false);

const handleImport = useCallback(async (file: File) => {
  if (!file.name.endsWith('.pptx')) {
    showToast('Please select a .pptx file', 'error');
    return;
  }

  setIsImporting(true);
  try {
    const { presentation, warnings } = await importPptx(file);
    await savePresentation(presentation);

    if (warnings.length > 0) {
      const counts: Record<string, number> = {};
      warnings.forEach((w) => {
        const key = w.elementType || w.type;
        counts[key] = (counts[key] || 0) + 1;
      });
      const summary = Object.entries(counts)
        .map(([type, count]) => `${count} ${type}${count > 1 ? 's' : ''}`)
        .join(', ');
      showToast(`Imported with skipped elements: ${summary}`, 'warning');
    } else {
      showToast('Presentation imported successfully', 'success');
    }

    navigate({ to: '/editor/$id', params: { id: presentation.id } });
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Failed to import file',
      'error'
    );
  } finally {
    setIsImporting(false);
  }
}, [navigate]);

const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file) handleImport(file);
  e.target.value = '';
};

const handleDrop = useCallback((e: React.DragEvent) => {
  e.preventDefault();
  setIsDragOver(false);
  const file = e.dataTransfer.files[0];
  if (file) handleImport(file);
}, [handleImport]);

const handleDragOver = (e: React.DragEvent) => {
  e.preventDefault();
  setIsDragOver(true);
};

const handleDragLeave = () => {
  setIsDragOver(false);
};
```

Add import button next to "New Presentation":
```tsx
<input
  ref={fileInputRef}
  type="file"
  accept=".pptx"
  onChange={handleFileSelect}
  className="hidden"
/>
<Button
  onClick={() => fileInputRef.current?.click()}
  disabled={isImporting}
  variant="outline"
>
  <Upload className="mr-2 h-4 w-4" />
  {isImporting ? 'Importing...' : 'Import PPTX'}
</Button>
```

Wrap presentation list with drag-drop zone:
```tsx
<div
  onDrop={handleDrop}
  onDragOver={handleDragOver}
  onDragLeave={handleDragLeave}
  className={`min-h-[200px] rounded-lg border-2 border-dashed p-4 transition-colors ${
    isDragOver ? 'border-primary bg-primary/5' : 'border-transparent'
  }`}
>
  {isDragOver && (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-primary/10">
      <p className="text-lg font-medium text-primary">Drop .pptx file here</p>
    </div>
  )}
  {/* existing presentation list */}
</div>
```

Add ToastContainer at the end of the component:
```tsx
<ToastContainer />
```

- [ ] **Step 3: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add src/routes/index.tsx
git commit -m "feat(import): add PPTX import UI to home page"
```

---

## Chunk 6: Testing and Final Integration

### Task 10: Manual Testing

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Test with a sample PPTX**

1. Create a simple PPTX in PowerPoint/Google Slides with:
   - A text box with title
   - A rectangle shape
   - An image
   - A table (to test warning)

2. Go to home page
3. Click "Import PPTX" and select the file
4. Verify:
   - Presentation loads in editor
   - Text, shape, image appear
   - Toast shows warning about skipped table

- [ ] **Step 3: Test drag-and-drop**

1. Drag the same PPTX file onto home page
2. Verify same import behavior

- [ ] **Step 4: Test error cases**

1. Try importing a non-PPTX file (e.g., .pdf)
2. Verify error toast appears

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat(import): complete PPTX import feature"
```

---

## Summary

| Chunk | Tasks | Description |
|-------|-------|-------------|
| 1 | 1-2 | Dependencies and types |
| 2 | 3 | Parser utilities |
| 3 | 4-6 | Element converters (text, shape, image) |
| 4 | 7 | Main importer orchestrator |
| 5 | 8-9 | UI integration (toast, home page) |
| 6 | 10 | Manual testing |

Total: 10 tasks, ~45 minutes estimated implementation time.
