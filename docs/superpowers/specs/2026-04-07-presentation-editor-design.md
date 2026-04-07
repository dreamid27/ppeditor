# Presentation Editor - Design Spec

**Date:** 2026-04-07
**Status:** Approved
**Project:** ppoint-editor

---

## Overview

Internal presentation editor tool untuk tim Nodeflux dengan branding yang konsisten. Editor full-featured seperti Canva dengan kemampuan export ke PPTX dan PDF.

---

## Requirements

| Aspect | Decision |
|--------|----------|
| Use case | Internal tool Nodeflux |
| Editor type | Full editor (Canva-like) - drag, resize, rotate, layers |
| MVP elements | Text, shapes (rect, ellipse, triangle, arrow), images |
| Export formats | PPTX + PDF |
| Rendering | Konva.js + react-konva (Canvas 2D) |
| Storage | Local only (IndexedDB) |
| Design system | Shadcn + Figtree/Geist fonts |

---

## Architecture

### High-Level Overview

```
┌─────────────────────────────────────────┐
│            UI Layer (React)             │
│  Toolbar, Panels, Menus (shadcn/ui)     │
└─────────────────┬───────────────────────┘
                  │
┌─────────────────▼───────────────────────┐
│         Canvas Layer (Konva)            │
│  Rendering, Interaction, Transform      │
└─────────────────┬───────────────────────┘
                  │
┌─────────────────▼───────────────────────┐
│      Document Model (State/Store)       │
│  Single source of truth (JSON)          │
└─────────────────┬───────────────────────┘
                  │
        ┌─────────┴─────────┐
        ▼                   ▼
┌───────────────┐   ┌───────────────┐
│   Persistence │   │    Export     │
│  (IndexedDB)  │   │ (PPTX / PDF)  │
└───────────────┘   └───────────────┘
```

### App Layout

```
┌─────────────────────────────────────────────────────────────────┐
│                           Top Bar                               │
│              (File name, Export, Undo/Redo)                     │
├──────────┬──────────────────────────────────────┬───────────────┤
│          │                                      │               │
│  Toolbar │         Canvas Area                  │   Properties  │
│  (Left)  │         (Konva Stage)                │   Panel       │
│          │                                      │   (Right)     │
│ - Shapes │    ┌─────────────────────────┐       │               │
│ - Text   │    │                         │       │ - Position    │
│ - Image  │    │      Slide Preview      │       │ - Size        │
│          │    │      (16:9 ratio)       │       │ - Colors      │
│          │    │                         │       │ - Font        │
│          │    └─────────────────────────┘       │ - etc         │
│          │                                      │               │
├──────────┴──────────────────────────────────────┴───────────────┤
│                     Slide Thumbnails (Bottom)                    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Document Model

### Core Types

```typescript
interface Presentation {
  id: string;
  title: string;
  slides: Slide[];
  meta: {
    createdAt: Date;
    updatedAt: Date;
    slideSize: { width: number; height: number }; // 16:9 default
  };
}

interface Slide {
  id: string;
  background: Background;
  elements: Element[];
}

type Background =
  | { type: 'solid'; color: string }
  | { type: 'image'; src: string };

type Element = TextElement | ShapeElement | ImageElement;

interface BaseElement {
  id: string;
  type: string;
  position: { x: number; y: number };  // percentage (0-1)
  size: { width: number; height: number };  // percentage (0-1)
  rotation: number;  // degrees
  opacity: number;
  locked: boolean;
  zIndex: number;
}

interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  style: {
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    color: string;
    align: 'left' | 'center' | 'right';
    lineHeight: number;
  };
}

interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: 'rectangle' | 'ellipse' | 'triangle' | 'arrow' | 'line';
  style: {
    fill: string;
    stroke: string;
    strokeWidth: number;
    cornerRadius?: number;
  };
}

interface ImageElement extends BaseElement {
  type: 'image';
  src: string;  // base64 or blob URL
  originalSize: { width: number; height: number };
  crop?: { top: number; right: number; bottom: number; left: number };
}
```

### Why Percentage-Based Positioning?

Internal model uses percentage (0-1) for position and size:
- Preview (Canvas): `0.1 * 1920px = 192px`
- Export (PPTX): `0.1 * 12192000 EMU`
- Both render at 10% from left = **1:1 match**

---

## Export Strategy

### PPTX Export

Using **PptxGenJS** library.

```
Document Model (JSON)
        │
        ▼
┌─────────────────────────┐
│   PPTX Exporter         │
│                         │
│ 1. Create presentation  │
│ 2. Loop slides          │
│ 3. Map elements:        │
│    - Text → addText()   │
│    - Shape → addShape() │
│    - Image → addImage() │
│ 4. Generate .pptx blob  │
└───────────┬─────────────┘
            ▼
      Download file
```

**Element Mapping:**

| Internal Model | PptxGenJS Method |
|----------------|------------------|
| TextElement | `slide.addText()` |
| ShapeElement (rect) | `slide.addShape('rect')` |
| ShapeElement (ellipse) | `slide.addShape('ellipse')` |
| ImageElement | `slide.addImage()` |
| Background solid | `slide.background = { color }` |
| Background image | `slide.background = { data }` |

**Unit Conversion:**

```typescript
const SLIDE_WIDTH_INCHES = 10;
const SLIDE_HEIGHT_INCHES = 5.625; // 16:9

function toInches(percentage: number, dimension: 'width' | 'height') {
  return percentage * (dimension === 'width' ? SLIDE_WIDTH_INCHES : SLIDE_HEIGHT_INCHES);
}
```

### PDF Export

Using **Konva → Image → jsPDF** approach.

```
Konva Stage
    │
    ▼ stage.toDataURL()
PNG/JPEG per slide
    │
    ▼ jsPDF
PDF file
```

This ensures 100% visual match with preview. Trade-off: text not selectable in PDF.

---

## Folder Structure

```
src/
├── routes/
│   ├── index.tsx
│   └── editor/
│       └── $id.tsx
│
├── components/
│   ├── ui/                    # shadcn (existing)
│   │
│   ├── editor/
│   │   ├── canvas.tsx
│   │   ├── slide-canvas.tsx
│   │   ├── toolbar.tsx
│   │   ├── properties-panel.tsx
│   │   ├── slide-list.tsx
│   │   ├── top-bar.tsx
│   │   │
│   │   └── elements/
│   │       ├── text-node.tsx
│   │       ├── shape-node.tsx
│   │       └── image-node.tsx
│   │
│   └── properties/
│       ├── text-properties.tsx
│       ├── shape-properties.tsx
│       └── image-properties.tsx
│
├── stores/
│   └── editor-store.ts
│
├── lib/
│   ├── document/
│   │   ├── types.ts
│   │   ├── defaults.ts
│   │   └── operations.ts
│   │
│   ├── export/
│   │   ├── pptx-exporter.ts
│   │   └── pdf-exporter.ts
│   │
│   ├── persistence/
│   │   └── indexed-db.ts
│   │
│   └── utils.ts
│
└── hooks/
    ├── use-editor.ts
    ├── use-keyboard.ts
    └── use-history.ts
```

---

## State Management

Using **Zustand** for editor state.

```typescript
interface EditorState {
  // Document
  presentation: Presentation;

  // UI State
  currentSlideId: string;
  selectedElementIds: string[];
  tool: 'select' | 'text' | 'shape' | 'image';

  // History
  history: Presentation[];
  historyIndex: number;

  // Actions
  setCurrentSlide: (id: string) => void;
  selectElements: (ids: string[]) => void;

  // Element CRUD
  addElement: (slideId: string, element: Element) => void;
  updateElement: (slideId: string, elementId: string, updates: Partial<Element>) => void;
  deleteElement: (slideId: string, elementId: string) => void;

  // Slide CRUD
  addSlide: () => void;
  deleteSlide: (id: string) => void;
  reorderSlides: (fromIndex: number, toIndex: number) => void;

  // History
  undo: () => void;
  redo: () => void;
}
```

---

## Dependencies

Additional dependencies to install:

```json
{
  "dependencies": {
    "react-konva": "^18.x",
    "konva": "^9.x",
    "pptxgenjs": "^3.x",
    "jspdf": "^2.x",
    "zustand": "^4.x",
    "idb-keyval": "^6.x",
    "nanoid": "^5.x",
    "immer": "^10.x"
  }
}
```

---

## Implementation Phases

### Phase 1: Foundation
- Setup Konva + react-konva
- Basic editor layout (toolbar, canvas, properties panel)
- Document model & Zustand store
- Render empty slide dengan background

### Phase 2: Basic Elements
- Add/render rectangle shape
- Add/render ellipse shape
- Selection & transform (drag, resize, rotate)
- Properties panel untuk shapes (fill, stroke, position)

### Phase 3: Text
- Add text element
- Text editing dengan hidden textarea overlay
- Text properties (font, size, color, alignment)

### Phase 4: Images
- Upload image dari local
- Render image di canvas
- Resize & position image

### Phase 5: Multi-slide
- Slide thumbnails list
- Add/delete/reorder slides
- Navigate antar slides
- Slide background (solid color)

### Phase 6: Polish & UX
- Undo/redo
- Keyboard shortcuts (Delete, Ctrl+C/V, Ctrl+Z)
- Snap to grid / guidelines
- Z-index (bring to front/back)

### Phase 7: Export
- PPTX export dengan PptxGenJS
- PDF export (Konva → Image → PDF)

### Phase 8: Persistence
- Save to IndexedDB
- Load presentation
- Auto-save

---

## MVP Scope

**Included in MVP (Phase 1-7):**
- Full editor dengan shapes, text, images
- Multi-slide support
- Export PPTX & PDF
- Basic undo/redo

**Not included in MVP (future):**
- Collaboration
- Cloud storage
- Templates
- Charts & tables
- Animations/transitions
- Import PPTX
