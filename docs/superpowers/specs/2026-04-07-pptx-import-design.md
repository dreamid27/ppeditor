# PPTX Import Feature Design

## Overview

Add the ability to import .pptx files into the presentation editor, converting PowerPoint slides to the internal JSON format for viewing and editing.

## Requirements

- **Import fidelity**: Best-effort - import what we can, warn about unsupported elements
- **Interaction**: File upload button + drag-and-drop on home page
- **Unsupported elements**: Show warning summary (e.g., "2 tables and 1 chart were skipped")
- **Mixed text formatting**: Use dominant/first style for now, plan rich text support later
- **Location**: Home page only - creates a new presentation

## Technical Approach

Client-side parsing using JSZip + fast-xml-parser. No server required.

### Dependencies

```json
{
  "jszip": "^3.10.1",
  "fast-xml-parser": "^4.3.0"
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Home Page                               │
│  ┌─────────────────┐  ┌─────────────────────────────────┐   │
│  │ Import PPTX btn │  │  Drop zone (drag & drop)        │   │
│  └────────┬────────┘  └────────────────┬────────────────┘   │
│           └──────────┬─────────────────┘                     │
│                      ▼                                       │
│           ┌──────────────────┐                               │
│           │  File selected   │                               │
│           └────────┬─────────┘                               │
└────────────────────┼─────────────────────────────────────────┘
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                  PPTX Importer                               │
│  ┌────────────┐  ┌────────────┐  ┌─────────────────────┐    │
│  │  JSZip     │→ │ XML Parser │→ │ Element Converters  │    │
│  │ (unzip)    │  │            │  │ (text/shape/image)  │    │
│  └────────────┘  └────────────┘  └──────────┬──────────┘    │
│                                             ▼                │
│                                  ┌──────────────────────┐   │
│                                  │ ImportResult         │   │
│                                  │ - presentation: ...  │   │
│                                  │ - warnings: [...]    │   │
│                                  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┘
│  Save to IndexedDB → Navigate to Editor                      │
│  Show warnings toast if any skipped elements                 │
└─────────────────────────────────────────────────────────────┘
```

## PPTX File Structure

```
├── [Content_Types].xml
├── _rels/.rels
├── ppt/
│   ├── presentation.xml          # Slide order, dimensions
│   ├── _rels/presentation.xml.rels
│   ├── slides/
│   │   ├── slide1.xml            # Slide content
│   │   ├── slide2.xml
│   │   └── _rels/
│   │       ├── slide1.xml.rels   # Image references
│   │       └── slide2.xml.rels
│   └── media/
│       ├── image1.png            # Embedded images
│       └── image2.jpg
```

## Parsing Flow

1. Unzip with JSZip
2. Read `presentation.xml` → get slide dimensions, slide order
3. For each slide XML:
   - Parse `<p:sp>` (shapes) → convert to ShapeElement
   - Parse `<p:txBody>` (text) → convert to TextElement
   - Parse `<p:pic>` (pictures) → extract image from media/, convert to ImageElement
4. Collect warnings for unsupported elements

## Coordinate Conversion

PPTX uses EMUs (English Metric Units):
- 914400 EMUs = 1 inch = 72 points
- Formula: `points = emu / 12700`

## Element Conversion

### Text Elements

```xml
<!-- PPTX structure -->
<p:sp>
  <p:txBody>
    <a:p>
      <a:r>
        <a:rPr sz="2400" b="1"/>
        <a:t>Hello</a:t>
      </a:r>
    </a:p>
  </p:txBody>
</p:sp>
```

Converts to:
```typescript
TextElement {
  content: "Hello",
  style: {
    fontSize: 24,        // sz / 100
    fontWeight: 700,     // b="1" → bold
    fontFamily: "Arial", // from <a:latin typeface="Arial"/>
    color: "#000000",    // from <a:solidFill>
    align: "left",       // from <a:pPr algn="l|ctr|r"/>
  }
}
```

### Shape Elements

| PPTX `<a:prstGeom prst="...">` | ShapeType |
|-------------------------------|-----------|
| rect | rectangle |
| ellipse | ellipse |
| triangle | triangle |
| line | line |
| rightArrow | arrow |
| (other) | warning - unsupported |

### Image Elements

1. Find `<a:blip r:embed="rId2"/>` in slide XML
2. Look up `rId2` in `slideN.xml.rels` → get `../media/image1.png`
3. Read image from ZIP, convert to base64 data URL

### Skipped Elements (Warnings)

- `<p:graphicFrame>` - tables, charts, SmartArt
- `<p:grpSp>` - grouped shapes
- `<mc:AlternateContent>` - fallback content
- Complex shapes not in ShapeType

## File Structure

```
src/lib/import/
├── pptx-importer.ts      # Main orchestrator
├── pptx-parser.ts        # XML parsing helpers
├── converters/
│   ├── text-converter.ts
│   ├── shape-converter.ts
│   └── image-converter.ts
└── types.ts              # Import-specific types
```

## Types

```typescript
interface ImportResult {
  presentation: Presentation;
  warnings: ImportWarning[];
}

interface ImportWarning {
  slideIndex: number;
  type: 'unsupported_element' | 'unsupported_shape' | 'missing_image';
  message: string;
  elementType?: string; // e.g., "table", "chart", "SmartArt"
}

// Main function signature
async function importPptx(file: File): Promise<ImportResult>
```

## UI/UX

### Home Page Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Presentations                                               │
│  Create and manage your presentations                        │
│                                                              │
│  ┌─────────────────┐  ┌─────────────────┐                   │
│  │ + New           │  │ ↑ Import PPTX   │                   │
│  │   Presentation  │  │                 │                   │
│  └─────────────────┘  └─────────────────┘                   │
│                                                              │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│  │          Drag & drop .pptx file here                 │   │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│                                                              │
│  [Existing presentations list...]                            │
└─────────────────────────────────────────────────────────────┘
```

### Import Flow

1. User clicks "Import PPTX" or drags file
2. Show loading state: "Importing presentation..."
3. Parse PPTX → create Presentation object
4. Save to IndexedDB
5. Navigate to editor with new presentation
6. If warnings exist, show toast: "Imported successfully. 3 elements were skipped (2 tables, 1 chart)"

### Error Handling

| Error | Message |
|-------|---------|
| Invalid file (not ZIP) | "This doesn't appear to be a valid PPTX file" |
| Corrupted PPTX | "Could not read this file. It may be corrupted." |
| Empty presentation | "This presentation has no slides" |

## Integration Points

- **Home page** (`src/routes/index.tsx`) - add import button + drag-drop zone
- **Editor store** - use existing `setPresentation()` to load imported data
- **Toast component** - show warnings after import

## Future Improvements

- Rich text support (mixed formatting within text boxes)
- Grouped shapes support
- Table import
- Chart import (as images initially)
- Import into existing presentation (editor)
