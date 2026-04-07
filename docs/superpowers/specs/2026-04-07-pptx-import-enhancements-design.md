# PPTX Import Enhancements - Custom Geometry, Gradients, Image Opacity

## Overview

Enhance the PPTX importer to support custom geometry shapes (SVG paths), gradient fills, and image opacity. These elements are currently being silently dropped during import, resulting in loss of visual fidelity.

## Problem Statement

When importing `test.pptx`, the following elements are lost:
- **Custom geometry shapes** (`<a:custGeom>`) - icons, decorative elements using SVG-like paths
- **Gradient fills** (`<a:gradFill>`) - shapes with linear gradient backgrounds
- **Image opacity** (`<a:alphaModFix>`) - images with transparency

The current importer only handles:
- Preset geometry shapes (`<a:prstGeom>`)
- Solid fills (`<a:solidFill>`)
- Images at 100% opacity

## Solution

### Approach: Full Type Extension

Extend the document model to natively support paths and gradients, then update the importer and renderer.

## Type Changes

### `src/lib/document/types.ts`

#### ShapeType Extension
```typescript
export type ShapeType = 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line' | 'path';
```

#### Gradient Types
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

#### ShapeStyle Update
```typescript
export interface ShapeStyle {
  fill: Fill;              // Changed from string to Fill union
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}
```

#### ShapeElement Extension
```typescript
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
```

## OOXML to SVG Path Conversion

### New File: `src/lib/import/converters/path-converter.ts`

Converts OOXML path commands to SVG path string.

#### OOXML to SVG Command Mapping

| OOXML Element | SVG Command | Description |
|---------------|-------------|-------------|
| `<a:moveTo><a:pt x="X" y="Y"/></a:moveTo>` | `M X Y` | Move to point |
| `<a:lnTo><a:pt x="X" y="Y"/></a:lnTo>` | `L X Y` | Line to point |
| `<a:cubicBezTo><a:pt x="X1" y="Y1"/><a:pt x="X2" y="Y2"/><a:pt x="X" y="Y"/></a:cubicBezTo>` | `C X1 Y1 X2 Y2 X Y` | Cubic bezier curve |
| `<a:quadBezTo><a:pt x="X1" y="Y1"/><a:pt x="X" y="Y"/></a:quadBezTo>` | `Q X1 Y1 X Y` | Quadratic bezier curve |
| `<a:close/>` | `Z` | Close path |

#### Function Signature
```typescript
interface PathConversionResult {
  pathData: string;
  viewBox: { width: number; height: number };
}

export function convertOoxmlPathToSvg(
  pathLst: unknown
): PathConversionResult | null;
```

#### Example Conversion

OOXML input:
```xml
<a:pathLst>
  <a:path w="711200" h="711200">
    <a:moveTo><a:pt x="152403" y="0"/></a:moveTo>
    <a:lnTo><a:pt x="558797" y="0"/></a:lnTo>
    <a:cubicBezTo>
      <a:pt x="642910" y="0"/>
      <a:pt x="711200" y="68290"/>
      <a:pt x="711200" y="152403"/>
    </a:cubicBezTo>
    <a:close/>
  </a:path>
</a:pathLst>
```

SVG output:
```
M 152403 0 L 558797 0 C 642910 0 711200 68290 711200 152403 Z
```

ViewBox: `{ width: 711200, height: 711200 }`

## Gradient Parsing

### Update: `src/lib/import/pptx-parser.ts`

Add `parseGradientFill()` function.

#### OOXML Gradient Structure
```xml
<a:gradFill>
  <a:gsLst>
    <a:gs pos="0">
      <a:srgbClr val="191919">
        <a:alpha val="90196"/>
      </a:srgbClr>
    </a:gs>
    <a:gs pos="50000">
      <a:srgbClr val="191919"/>
    </a:gs>
    <a:gs pos="100000">
      <a:srgbClr val="6366F1"/>
    </a:gs>
  </a:gsLst>
  <a:lin ang="2700000" scaled="0"/>
</a:gradFill>
```

#### Conversion Logic
- `pos` is in 1/1000ths of a percent: `pos / 100000` → 0-1 range
- `ang` is in 60000ths of a degree: `ang / 60000` → degrees
- `alpha val` is in 1/1000ths of a percent: `val / 100000` → 0-1 range

#### Gradient Angle Convention
OOXML gradient angles:
- 0 = left to right (→)
- 90 degrees (5400000) = top to bottom (↓)
- 180 degrees (10800000) = right to left (←)

This maps directly to our internal angle representation. Konva uses start/end points rather than angles, so we convert using trigonometry in `getKonvaFillProps()`.

#### Function Signature
```typescript
export function parseGradientFill(
  gradFill: Record<string, unknown>
): LinearGradient | null;
```

## Shape Converter Updates

### Update: `src/lib/import/converters/shape-converter.ts`

#### Logic Changes

```typescript
export function convertShapeElement(shapeNode, slideIndex, zIndex) {
  const spPr = shapeNode.spPr;
  if (!spPr) return { element: null, warning: null };

  // Try preset geometry first
  const presetGeom = spPr.prstGeom?.['@_prst'];
  if (presetGeom) {
    // Existing preset shape logic...
  }

  // Try custom geometry
  const customGeom = spPr.custGeom;
  if (customGeom) {
    const pathResult = convertOoxmlPathToSvg(customGeom.pathLst);
    if (pathResult) {
      return {
        element: {
          // ... base properties
          shapeType: 'path',
          pathData: pathResult.pathData,
          viewBox: pathResult.viewBox,
          style: { fill: parseFill(spPr), ... }
        },
        warning: null
      };
    }
    // Path conversion failed
    return {
      element: null,
      warning: {
        slideIndex,
        type: 'unsupported_shape',
        message: 'Failed to parse custom geometry path',
      }
    };
  }

  // No geometry found
  return {
    element: null,
    warning: {
      slideIndex,
      type: 'unsupported_shape',
      message: 'Shape has no recognized geometry',
    }
  };
}
```

#### Fill Parsing Order

```typescript
function parseFill(spPr: Record<string, unknown>): Fill {
  // 1. Check for gradient fill
  if (spPr.gradFill) {
    const gradient = parseGradientFill(spPr.gradFill);
    if (gradient) return gradient;
  }

  // 2. Check for solid fill
  if (spPr.solidFill) {
    return parseColor(spPr.solidFill);
  }

  // 3. Check for no fill
  if (spPr.noFill) {
    return 'transparent';
  }

  // 4. Default
  return '#000000';
}
```

## Image Converter Updates

### Update: `src/lib/import/converters/image-converter.ts`

#### Parse Alpha from blipFill

```typescript
// Look for alphaModFix in blip
const blip = picNode.blipFill?.blip;
const alphaModFix = blip?.alphaModFix;

let opacity = 1;
if (alphaModFix?.['@_amt']) {
  // amt is in 1/1000ths of a percent (40000 = 40% = 0.4)
  opacity = parseInt(alphaModFix['@_amt'], 10) / 100000;
}

return {
  element: {
    // ... other properties
    opacity,  // Now correctly parsed
  },
  warning: null,
};
```

## Renderer Updates

### Update: `src/components/editor/elements/shape-node.tsx`

#### Import Path Component
```typescript
import { Path } from 'react-konva';
```

#### Add Path Rendering Case

**Coordinate System Note**: SVG paths have their origin at (0,0) within the path's coordinate system (defined by viewBox). When rendering:
- The `x` and `y` props position the path's origin on the canvas
- The path data uses coordinates relative to this origin
- `scaleX` and `scaleY` scale the path to fit the element's size

```typescript
case 'path':
  // Scale factor to fit path's viewBox coordinates into element's pixel size
  const scalePathX = width / (element.viewBox?.width || 1);
  const scalePathY = height / (element.viewBox?.height || 1);

  return (
    <Path
      {...commonProps}
      {...fillProps}
      data={element.pathData}
      scaleX={scalePathX}
      scaleY={scalePathY}
    />
  );
```

This means a path with viewBox `{ width: 711200, height: 711200 }` and element size `{ width: 100, height: 100 }` pixels will scale by `100/711200 ≈ 0.00014` to fit.

#### Gradient Helper Function
```typescript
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
  // Konva doesn't support per-stop opacity directly, so we convert to RGBA
  const colorStops: (number | string)[] = [];
  for (const stop of stops) {
    colorStops.push(stop.position);
    // Convert hex color + opacity to rgba format
    const color = hexToRgba(stop.color, stop.opacity ?? 1);
    colorStops.push(color);
  }

  return {
    fillLinearGradientStartPoint: { x: startX, y: startY },
    fillLinearGradientEndPoint: { x: endX, y: endY },
    fillLinearGradientColorStops: colorStops,
  };
}

/**
 * Convert hex color + opacity to rgba string
 */
function hexToRgba(hex: string, opacity: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}
```

#### Update commonProps
```typescript
const fillProps = getKonvaFillProps(element.style.fill, width, height);

const commonProps = {
  ref: shapeRef,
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

// Apply fillProps separately to each shape
```

## Error Handling

### Unsupported Path Commands

For OOXML path commands not yet supported (e.g., `<a:arcTo>`):
- Skip the command, continue parsing
- Log warning: `"Skipped unsupported path command: arcTo"`
- Shape renders partially rather than not at all

### Unsupported Gradient Types

For radial gradients or pattern fills:
- Fall back to first color as solid fill
- Add warning: `"Unsupported fill type: radial gradient, using solid color"`

### No Geometry Found

Shapes without recognized geometry now generate warnings:
```typescript
{
  slideIndex: 0,
  type: 'unsupported_shape',
  message: 'Shape has no recognized geometry',
}
```

## Files Changed

| File | Change Type | Description |
|------|-------------|-------------|
| `src/lib/document/types.ts` | Modify | Add path to ShapeType, add gradient types, extend ShapeElement |
| `src/lib/import/pptx-parser.ts` | Modify | Add parseGradientFill() function |
| `src/lib/import/converters/path-converter.ts` | New | OOXML to SVG path conversion |
| `src/lib/import/converters/shape-converter.ts` | Modify | Handle custGeom, gradients, better warnings |
| `src/lib/import/converters/image-converter.ts` | Modify | Parse alphaModFix for opacity |
| `src/components/editor/elements/shape-node.tsx` | Modify | Add Path rendering, gradient fill support |

## Testing

### Manual Testing

1. Import `test.pptx`
2. Verify all elements are visible:
   - Dark background (#191919)
   - Background image with 40% opacity
   - Gradient overlay
   - Robot icon (purple square with white icon)
   - Calendar and building icons
   - All text elements
   - Horizontal divider line

### Edge Cases

- Shapes with no geometry → warning generated
- Complex paths with unsupported commands → partial render + warning
- Radial gradients → solid color fallback + warning
- Failed path conversion → warning generated, element skipped

### Limitations

- **Nested paths**: If `<a:pathLst>` contains multiple `<a:path>` elements, only the first path is used. This is rare in practice; most custom shapes use a single path. Full support for combining multiple paths would require concatenating path strings and normalizing viewBox dimensions.
- **Arc commands**: `<a:arcTo>` is not supported; arcs are skipped with a warning. Shapes relying heavily on arcs may render incorrectly.

## Future Improvements

- Radial gradient support
- Pattern fill support
- `<a:arcTo>` path command support
- Path editing UI (bezier handles)
- Gradient editor UI
