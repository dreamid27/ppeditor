# PPTX Import Enhancements Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enhance PPTX importer to support custom geometry shapes (SVG paths), gradient fills, and image opacity.

**Architecture:** Extend document types to support paths and gradients, add OOXML-to-SVG path converter, update shape/image converters to parse new elements, update Konva renderer to display paths and gradients.

**Tech Stack:** TypeScript, React, Konva/react-konva, fast-xml-parser

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/document/types.ts` | Modify | Add `'path'` to ShapeType, add gradient types, extend ShapeElement |
| `src/lib/import/converters/path-converter.ts` | Create | Convert OOXML path commands to SVG path string |
| `src/lib/import/pptx-parser.ts` | Modify | Add `parseGradientFill()` and `hexToRgba()` functions |
| `src/lib/import/converters/shape-converter.ts` | Modify | Handle custGeom, gradient fills, improved warnings |
| `src/lib/import/converters/image-converter.ts` | Modify | Parse alphaModFix for image opacity |
| `src/components/editor/elements/shape-node.tsx` | Modify | Add Path rendering, gradient fill support |

---

## Chunk 1: Type Definitions

### Task 1: Extend Document Types

**Files:**
- Modify: `src/lib/document/types.ts`

- [ ] **Step 1: Add gradient types after ShapeType definition**

Open `src/lib/document/types.ts` and add after line 38 (after ShapeType):

```typescript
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
```

- [ ] **Step 2: Update ShapeType to include 'path'**

Change line 38 from:
```typescript
export type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line';
```

To:
```typescript
export type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line' | 'path';
```

- [ ] **Step 3: Update ShapeStyle to use Fill type**

Change ShapeStyle interface (around line 40-45) from:
```typescript
export interface ShapeStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}
```

To:
```typescript
export interface ShapeStyle {
  fill: Fill;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}
```

- [ ] **Step 4: Extend ShapeElement with path properties**

Add to ShapeElement interface (after `style: ShapeStyle;`):
```typescript
  pathData?: string;       // SVG path data for 'path' shapeType
  viewBox?: {              // Original coordinate system for path scaling
    width: number;
    height: number;
  };
```

- [ ] **Step 5: Run type check**

Run: `npx tsc --noEmit`
Expected: Type errors in files that use ShapeStyle.fill as string (we'll fix these next)

- [ ] **Step 6: Commit type changes**

```bash
git add src/lib/document/types.ts
git commit -m "feat(types): add path shapeType, gradient types, extend ShapeElement"
```

---

## Chunk 2: Path Converter

### Task 2: Create Path Converter

**Files:**
- Create: `src/lib/import/converters/path-converter.ts`

- [ ] **Step 1: Create path-converter.ts with interfaces and main function**

Create file `src/lib/import/converters/path-converter.ts`:

```typescript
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
```

- [ ] **Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No new errors from path-converter.ts

- [ ] **Step 3: Commit path converter**

```bash
git add src/lib/import/converters/path-converter.ts
git commit -m "feat(import): add OOXML to SVG path converter"
```

---

## Chunk 3: Gradient Parser

### Task 3: Add Gradient Parsing to pptx-parser.ts

**Files:**
- Modify: `src/lib/import/pptx-parser.ts`

- [ ] **Step 1: Add imports for gradient types**

At the top of `src/lib/import/pptx-parser.ts`, add import:

```typescript
import type { LinearGradient, GradientStop, Fill } from '@/lib/document/types';
```

- [ ] **Step 2: Add hexToRgba helper function**

Add after the `ensureArray` function (at end of file):

```typescript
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
```

- [ ] **Step 3: Add parseGradientFill function**

Add after `hexToRgba`:

```typescript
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
```

- [ ] **Step 4: Add parseFill function**

Add after `parseGradientFill`:

```typescript
/**
 * Parse fill from shape properties
 * Checks gradient, solid, and noFill in order
 */
export function parseFill(spPr: Record<string, unknown> | undefined): Fill {
  if (!spPr) return '#000000';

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

  // 3. Check for no fill
  if (spPr.noFill !== undefined) {
    return 'transparent';
  }

  // 4. Default
  return '#000000';
}
```

- [ ] **Step 5: Run type check**

Run: `npx tsc --noEmit`
Expected: May have errors in shape-converter.ts (we'll fix next)

- [ ] **Step 6: Commit gradient parser**

```bash
git add src/lib/import/pptx-parser.ts
git commit -m "feat(import): add gradient fill parser and hexToRgba helper"
```

---

## Chunk 4: Shape Converter Updates

### Task 4: Update Shape Converter for Custom Geometry and Gradients

**Files:**
- Modify: `src/lib/import/converters/shape-converter.ts`

- [ ] **Step 1: Add imports for path converter and parseFill**

At the top of `src/lib/import/converters/shape-converter.ts`, update imports:

```typescript
import type { ShapeElement, ShapeType, ShapeStyle } from '@/lib/document/types';
import { emuToPoints, parseFill } from '../pptx-parser';
import { convertOoxmlPathToSvg } from './path-converter';
import type { ImportWarning } from '../types';
import { v4 as uuidv4 } from 'uuid';
```

- [ ] **Step 2: Update ShapeNode interface to include custGeom**

Update the ShapeNode interface to add custGeom:

```typescript
interface ShapeNode {
  spPr?: {
    xfrm?: ShapeProps;
    prstGeom?: { '@_prst'?: string };
    custGeom?: { pathLst?: unknown };
    solidFill?: FillProps;
    gradFill?: Record<string, unknown>;
    noFill?: unknown;
    ln?: LineProps;
  };
}
```

- [ ] **Step 3: Rewrite convertShapeElement function**

Replace the entire `convertShapeElement` function with:

```typescript
export function convertShapeElement(
  shapeNode: ShapeNode,
  slideIndex: number,
  zIndex: number
): ShapeConversionResult {
  const spPr = shapeNode.spPr;
  if (!spPr) {
    return { element: null, warning: null };
  }

  // Get position and size (common to all shapes)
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

  // Parse fill (handles gradient, solid, noFill)
  const fill = parseFill(spPr as Record<string, unknown>);

  // Parse stroke
  const strokeWidth = spPr.ln?.['@_w']
    ? emuToPoints(spPr.ln['@_w'])
    : 0;
  const strokeColor = spPr.ln?.solidFill
    ? (typeof spPr.ln.solidFill === 'object'
        ? (spPr.ln.solidFill as FillProps).srgbClr?.['@_val']
          ? `#${(spPr.ln.solidFill as FillProps).srgbClr?.['@_val']}`
          : '#000000'
        : '#000000')
    : '#000000';

  const style: ShapeStyle = {
    fill,
    stroke: strokeColor,
    strokeWidth,
  };

  // Try preset geometry first
  const presetGeom = spPr.prstGeom?.['@_prst'];
  if (presetGeom) {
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

  // Try custom geometry
  const customGeom = spPr.custGeom;
  if (customGeom) {
    const pathResult = convertOoxmlPathToSvg(customGeom.pathLst as Record<string, unknown>);
    if (pathResult) {
      return {
        element: {
          id: uuidv4(),
          type: 'shape',
          shapeType: 'path',
          position,
          size,
          rotation,
          opacity: 1,
          locked: false,
          zIndex,
          style,
          pathData: pathResult.pathData,
          viewBox: pathResult.viewBox,
        },
        warning: null,
      };
    }

    // Path conversion failed
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'unsupported_shape',
        message: 'Failed to parse custom geometry path',
      },
    };
  }

  // No geometry found
  return {
    element: null,
    warning: {
      slideIndex,
      type: 'unsupported_shape',
      message: 'Shape has no recognized geometry',
    },
  };
}
```

- [ ] **Step 4: Run type check**

Run: `npx tsc --noEmit`
Expected: May have errors in shape-node.tsx (we'll fix later)

- [ ] **Step 5: Commit shape converter**

```bash
git add src/lib/import/converters/shape-converter.ts
git commit -m "feat(import): add custom geometry and gradient support to shape converter"
```

---

## Chunk 5: Image Converter Updates

### Task 5: Add Image Opacity Parsing

**Files:**
- Modify: `src/lib/import/converters/image-converter.ts`

- [ ] **Step 1: Update BlipFill interface**

Update the BlipFill interface to include alphaModFix:

```typescript
interface BlipFill {
  blip?: {
    '@_embed'?: string;
    alphaModFix?: { '@_amt'?: string };
  };
}
```

- [ ] **Step 2: Parse opacity in convertImageElement**

In the `convertImageElement` function, after getting the embedId, add opacity parsing:

Find this section:
```typescript
  // Parse rotation
  let rotation = 0;
  if (xfrm?.['@_rot']) {
    rotation = parseInt(xfrm['@_rot'], 10) / 60000;
  }
```

Add after it:
```typescript
  // Parse opacity from alphaModFix
  let opacity = 1;
  const alphaModFix = picNode.blipFill?.blip?.alphaModFix;
  if (alphaModFix?.['@_amt']) {
    // amt is in 1/1000ths of a percent (40000 = 40% = 0.4)
    opacity = parseInt(alphaModFix['@_amt'], 10) / 100000;
  }
```

- [ ] **Step 3: Use parsed opacity in return**

In the return statement, change `opacity: 1,` to `opacity,`

- [ ] **Step 4: Run type check**

Run: `npx tsc --noEmit`
Expected: Should pass or only have shape-node.tsx errors

- [ ] **Step 5: Commit image converter**

```bash
git add src/lib/import/converters/image-converter.ts
git commit -m "feat(import): add image opacity parsing from alphaModFix"
```

---

## Chunk 6: Renderer Updates

### Task 6: Update Shape Node Renderer

**Files:**
- Modify: `src/components/editor/elements/shape-node.tsx`

- [ ] **Step 1: Add Path import**

At the top of the file, update the react-konva import:

```typescript
import { Rect, Ellipse, RegularPolygon, Arrow, Line, Path, Transformer } from 'react-konva';
```

- [ ] **Step 2: Add Fill type import**

Add import for Fill type:

```typescript
import type { ShapeElement, Fill } from '@/lib/document/types';
```

- [ ] **Step 3: Add hexToRgba helper function**

Add before the ShapeNode component:

```typescript
/**
 * Convert hex color + opacity to rgba string
 */
function hexToRgba(hex: string, opacity: number): string {
  const cleanHex = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
```

- [ ] **Step 4: Add getKonvaFillProps helper function**

Add after hexToRgba:

```typescript
/**
 * Convert Fill to Konva fill props
 */
function getKonvaFillProps(
  fill: Fill,
  width: number,
  height: number
): Record<string, unknown> {
  if (typeof fill === 'string') {
    return { fill };
  }

  // Linear gradient
  const { angle, stops } = fill;
  const radians = (angle * Math.PI) / 180;

  // Calculate gradient endpoints based on angle
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  // Gradient line through center
  const startX = width / 2 - (cos * width) / 2;
  const startY = height / 2 - (sin * height) / 2;
  const endX = width / 2 + (cos * width) / 2;
  const endY = height / 2 + (sin * height) / 2;

  // Convert stops to Konva format: [pos, color, pos, color, ...]
  // Use RGBA to support per-stop opacity
  const colorStops: (number | string)[] = [];
  for (const stop of stops) {
    colorStops.push(stop.position);
    const color = hexToRgba(stop.color, stop.opacity ?? 1);
    colorStops.push(color);
  }

  return {
    fillLinearGradientStartPoint: { x: startX, y: startY },
    fillLinearGradientEndPoint: { x: endX, y: endY },
    fillLinearGradientColorStops: colorStops,
  };
}
```

- [ ] **Step 5: Update commonProps to use fillProps**

In the ShapeNode component, before `const commonProps = {`, add:

```typescript
  // Get fill props (handles solid colors and gradients)
  const fillProps = getKonvaFillProps(element.style.fill, width, height);
```

Then update commonProps to remove the `fill` property:

```typescript
  const commonProps = {
    ref: shapeRef as any,
    x,
    y,
    rotation: element.rotation,
    opacity: element.opacity,
    stroke: element.style.stroke,
    strokeWidth: element.style.strokeWidth,
    draggable: !element.locked,
    onClick: handleSelect,
    onTap: handleSelect,
    onDragEnd: handleDragEnd,
    onTransformEnd: handleTransformEnd,
  };
```

- [ ] **Step 6: Update renderShape to spread fillProps and add path case**

Update the renderShape function to spread fillProps into each shape and add the path case:

```typescript
  const renderShape = () => {
    switch (element.shapeType) {
      case 'rectangle':
        return (
          <Rect
            {...commonProps}
            {...fillProps}
            width={width}
            height={height}
            cornerRadius={element.style.cornerRadius || 0}
          />
        );
      case 'ellipse':
        return (
          <Ellipse
            {...commonProps}
            {...fillProps}
            x={x + width / 2}
            y={y + height / 2}
            radiusX={width / 2}
            radiusY={height / 2}
          />
        );
      case 'triangle':
        return (
          <RegularPolygon
            {...commonProps}
            {...fillProps}
            x={x + width / 2}
            y={y + height / 2}
            sides={3}
            radius={Math.min(width, height) / 2}
          />
        );
      case 'arrow':
        return (
          <Arrow
            {...commonProps}
            {...fillProps}
            points={[0, height / 2, width, height / 2]}
            pointerLength={20}
            pointerWidth={20}
          />
        );
      case 'line':
        return (
          <Line
            {...commonProps}
            {...fillProps}
            points={[0, 0, width, height]}
          />
        );
      case 'path':
        // Scale factor to fit path's viewBox coordinates into element's pixel size
        const scalePathX = width / (element.viewBox?.width || 1);
        const scalePathY = height / (element.viewBox?.height || 1);

        return (
          <Path
            {...commonProps}
            {...fillProps}
            data={element.pathData || ''}
            scaleX={scalePathX}
            scaleY={scalePathY}
          />
        );
      default:
        return null;
    }
  };
```

- [ ] **Step 7: Run type check and build**

Run: `npx tsc --noEmit && npm run build`
Expected: Build should succeed

- [ ] **Step 8: Commit renderer updates**

```bash
git add src/components/editor/elements/shape-node.tsx
git commit -m "feat(editor): add path rendering and gradient fill support"
```

---

## Chunk 7: Testing and Verification

### Task 7: Manual Testing

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Import test.pptx**

1. Open the app in browser
2. Click "Import PPTX" or drag `test.pptx` onto the page
3. Verify the presentation imports

- [ ] **Step 3: Verify elements are visible**

Check that the following are rendered:
- Dark background (#191919)
- Background image with reduced opacity (should be ~40% visible)
- Gradient overlay (dark to purple)
- Robot icon (purple rounded square with white robot shape)
- Calendar and building icons (purple with white shapes)
- All text elements (title, subtitle, date, etc.)
- Horizontal purple divider line

- [ ] **Step 4: Test element interaction**

1. Click on the robot icon - should select it
2. Drag it - should move
3. Resize it - should scale properly
4. Check gradient shapes render gradients (not solid colors)

- [ ] **Step 5: Check console for warnings**

Open browser dev tools and check console for any import warnings about unsupported elements.

- [ ] **Step 6: Final commit**

If all tests pass:

```bash
git add -A
git commit -m "feat(import): complete PPTX import enhancements

- Add SVG path support for custom geometry shapes
- Add gradient fill support with per-stop opacity
- Add image opacity parsing from alphaModFix
- Update Konva renderer for paths and gradients

Closes #XXX"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Extend document types | types.ts |
| 2 | Create path converter | path-converter.ts |
| 3 | Add gradient parser | pptx-parser.ts |
| 4 | Update shape converter | shape-converter.ts |
| 5 | Add image opacity | image-converter.ts |
| 6 | Update renderer | shape-node.tsx |
| 7 | Manual testing | - |
