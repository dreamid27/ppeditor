# Presentation Editor Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an internal Canva-like presentation editor with PPTX/PDF export for Nodeflux team.

**Architecture:** React + Konva.js for canvas rendering, Zustand for state management, percentage-based positioning for 1:1 preview/export match. Single source of truth document model drives both preview and export.

**Tech Stack:** React 19, TanStack Router, Konva.js + react-konva, Zustand, PptxGenJS, jsPDF, idb-keyval, shadcn/ui

**Spec:** `docs/superpowers/specs/2026-04-07-presentation-editor-design.md`

---

## File Structure

```
src/
├── routes/
│   ├── index.tsx                    # Landing page - list/create presentations
│   └── editor.$id.tsx               # Editor page
│
├── components/
│   ├── editor/
│   │   ├── canvas.tsx               # Konva Stage wrapper with zoom/pan
│   │   ├── slide-canvas.tsx         # Single slide renderer
│   │   ├── toolbar.tsx              # Left toolbar (tools & elements)
│   │   ├── properties-panel.tsx     # Right panel (selected element props)
│   │   ├── slide-list.tsx           # Bottom slide thumbnails
│   │   ├── top-bar.tsx              # Title, export, undo/redo buttons
│   │   └── elements/
│   │       ├── shape-node.tsx       # Konva shape renderer
│   │       ├── text-node.tsx        # Konva text renderer
│   │       └── image-node.tsx       # Konva image renderer
│   │
│   └── properties/
│       ├── shape-properties.tsx     # Shape fill/stroke/corner editor
│       ├── text-properties.tsx      # Font/size/color/align editor
│       └── image-properties.tsx     # Image crop/opacity editor
│
├── stores/
│   └── editor-store.ts              # Zustand store
│
├── lib/
│   ├── document/
│   │   ├── types.ts                 # TypeScript interfaces
│   │   ├── defaults.ts              # Default element values
│   │   └── operations.ts            # CRUD helpers
│   │
│   ├── export/
│   │   ├── pptx-exporter.ts         # Document → PPTX
│   │   └── pdf-exporter.ts          # Konva → PDF
│   │
│   └── persistence/
│       └── indexed-db.ts            # IndexedDB save/load
│
└── hooks/
    ├── use-keyboard.ts              # Keyboard shortcuts
    └── use-history.ts               # Undo/redo logic
```

---

## Chunk 1: Foundation & Dependencies

### Task 1.1: Install Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install canvas, state, and UI dependencies**

```bash
bun add konva react-konva zustand immer nanoid lucide-react
```

- [ ] **Step 2: Install export dependencies**

```bash
bun add pptxgenjs jspdf idb-keyval
```

- [ ] **Step 3: Verify installation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add package.json bun.lock
git commit -m "chore: add konva, zustand, pptxgenjs, jspdf dependencies"
```

---

### Task 1.2: Create Document Types

**Files:**
- Create: `src/lib/document/types.ts`

- [ ] **Step 1: Create types file with all interfaces**

```typescript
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
```

- [ ] **Step 2: Verify types compile**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/document/types.ts
git commit -m "feat: add document model types"
```

---

### Task 1.3: Create Default Values

**Files:**
- Create: `src/lib/document/defaults.ts`

- [ ] **Step 1: Create defaults file**

```typescript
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
```

- [ ] **Step 2: Verify compilation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/document/defaults.ts
git commit -m "feat: add default values for document elements"
```

---

### Task 1.4: Create Zustand Store

**Files:**
- Create: `src/stores/editor-store.ts`

- [ ] **Step 1: Create editor store**

```typescript
// src/stores/editor-store.ts

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  Presentation,
  Slide,
  SlideElement,
} from '@/lib/document/types';
import {
  createDefaultPresentation,
  createDefaultSlide,
} from '@/lib/document/defaults';

export type Tool = 'select' | 'text' | 'shape' | 'image';

interface EditorState {
  // Document
  presentation: Presentation;

  // UI State
  currentSlideId: string;
  selectedElementIds: string[];
  tool: Tool;

  // History
  history: Presentation[];
  historyIndex: number;
  maxHistoryLength: number;
}

interface EditorActions {
  // Presentation
  setPresentation: (presentation: Presentation) => void;
  updateTitle: (title: string) => void;

  // Slides
  setCurrentSlide: (slideId: string) => void;
  addSlide: (afterSlideId?: string) => void;
  deleteSlide: (slideId: string) => void;
  updateSlideBackground: (slideId: string, background: Slide['background']) => void;
  reorderSlides: (fromIndex: number, toIndex: number) => void;

  // Elements
  selectElements: (elementIds: string[]) => void;
  clearSelection: () => void;
  addElement: (slideId: string, element: SlideElement) => void;
  updateElement: (
    slideId: string,
    elementId: string,
    updates: Partial<SlideElement>
  ) => void;
  deleteElement: (slideId: string, elementId: string) => void;
  deleteSelectedElements: () => void;

  // Tools
  setTool: (tool: Tool) => void;

  // History
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Helpers
  getCurrentSlide: () => Slide | undefined;
  getSelectedElements: () => SlideElement[];
}

const initialPresentation = createDefaultPresentation();

export const useEditorStore = create<EditorState & EditorActions>()(
  immer((set, get) => ({
    // Initial State
    presentation: initialPresentation,
    currentSlideId: initialPresentation.slides[0].id,
    selectedElementIds: [],
    tool: 'select',
    history: [initialPresentation],
    historyIndex: 0,
    maxHistoryLength: 50,

    // Presentation Actions
    setPresentation: (presentation) =>
      set((state) => {
        state.presentation = presentation;
        state.currentSlideId = presentation.slides[0]?.id ?? '';
        state.selectedElementIds = [];
        state.history = [presentation];
        state.historyIndex = 0;
      }),

    updateTitle: (title) =>
      set((state) => {
        state.presentation.title = title;
        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    // Slide Actions
    setCurrentSlide: (slideId) =>
      set((state) => {
        state.currentSlideId = slideId;
        state.selectedElementIds = [];
      }),

    addSlide: (afterSlideId) =>
      set((state) => {
        const newSlide = createDefaultSlide();
        const index = afterSlideId
          ? state.presentation.slides.findIndex((s) => s.id === afterSlideId) + 1
          : state.presentation.slides.length;
        state.presentation.slides.splice(index, 0, newSlide);
        state.currentSlideId = newSlide.id;
        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    deleteSlide: (slideId) =>
      set((state) => {
        if (state.presentation.slides.length <= 1) return;
        const index = state.presentation.slides.findIndex((s) => s.id === slideId);
        if (index === -1) return;

        state.presentation.slides.splice(index, 1);

        if (state.currentSlideId === slideId) {
          const newIndex = Math.min(index, state.presentation.slides.length - 1);
          state.currentSlideId = state.presentation.slides[newIndex].id;
        }
        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    updateSlideBackground: (slideId, background) =>
      set((state) => {
        const slide = state.presentation.slides.find((s) => s.id === slideId);
        if (slide) {
          slide.background = background;
          state.presentation.meta.updatedAt = new Date().toISOString();
        }
      }),

    reorderSlides: (fromIndex, toIndex) =>
      set((state) => {
        const slides = state.presentation.slides;
        const [removed] = slides.splice(fromIndex, 1);
        slides.splice(toIndex, 0, removed);
        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    // Element Actions
    selectElements: (elementIds) =>
      set((state) => {
        state.selectedElementIds = elementIds;
      }),

    clearSelection: () =>
      set((state) => {
        state.selectedElementIds = [];
      }),

    addElement: (slideId, element) =>
      set((state) => {
        const slide = state.presentation.slides.find((s) => s.id === slideId);
        if (slide) {
          // Set zIndex to be on top
          const maxZIndex = Math.max(0, ...slide.elements.map((e) => e.zIndex));
          element.zIndex = maxZIndex + 1;
          slide.elements.push(element);
          state.selectedElementIds = [element.id];
          state.presentation.meta.updatedAt = new Date().toISOString();
        }
      }),

    updateElement: (slideId, elementId, updates) =>
      set((state) => {
        const slide = state.presentation.slides.find((s) => s.id === slideId);
        if (slide) {
          const element = slide.elements.find((e) => e.id === elementId);
          if (element) {
            Object.assign(element, updates);
            state.presentation.meta.updatedAt = new Date().toISOString();
          }
        }
      }),

    deleteElement: (slideId, elementId) =>
      set((state) => {
        const slide = state.presentation.slides.find((s) => s.id === slideId);
        if (slide) {
          const index = slide.elements.findIndex((e) => e.id === elementId);
          if (index !== -1) {
            slide.elements.splice(index, 1);
            state.selectedElementIds = state.selectedElementIds.filter(
              (id) => id !== elementId
            );
            state.presentation.meta.updatedAt = new Date().toISOString();
          }
        }
      }),

    deleteSelectedElements: () =>
      set((state) => {
        const slide = state.presentation.slides.find(
          (s) => s.id === state.currentSlideId
        );
        if (slide) {
          slide.elements = slide.elements.filter(
            (e) => !state.selectedElementIds.includes(e.id)
          );
          state.selectedElementIds = [];
          state.presentation.meta.updatedAt = new Date().toISOString();
        }
      }),

    // Tool Actions
    setTool: (tool) =>
      set((state) => {
        state.tool = tool;
      }),

    // History Actions
    pushHistory: () =>
      set((state) => {
        const newHistory = state.history.slice(0, state.historyIndex + 1);
        newHistory.push(JSON.parse(JSON.stringify(state.presentation)));

        if (newHistory.length > state.maxHistoryLength) {
          newHistory.shift();
        } else {
          state.historyIndex += 1;
        }

        state.history = newHistory;
      }),

    undo: () =>
      set((state) => {
        if (state.historyIndex > 0) {
          state.historyIndex -= 1;
          state.presentation = JSON.parse(
            JSON.stringify(state.history[state.historyIndex])
          );
          state.selectedElementIds = [];
        }
      }),

    redo: () =>
      set((state) => {
        if (state.historyIndex < state.history.length - 1) {
          state.historyIndex += 1;
          state.presentation = JSON.parse(
            JSON.stringify(state.history[state.historyIndex])
          );
          state.selectedElementIds = [];
        }
      }),

    // Helpers
    getCurrentSlide: () => {
      const state = get();
      return state.presentation.slides.find((s) => s.id === state.currentSlideId);
    },

    getSelectedElements: () => {
      const state = get();
      const slide = state.presentation.slides.find(
        (s) => s.id === state.currentSlideId
      );
      if (!slide) return [];
      return slide.elements.filter((e) =>
        state.selectedElementIds.includes(e.id)
      );
    },
  }))
);
```

- [ ] **Step 2: Verify compilation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/stores/editor-store.ts
git commit -m "feat: add zustand editor store with history support"
```

---

### Task 1.5: Create Editor Layout Shell

**Files:**
- Create: `src/routes/editor.$id.tsx`
- Create: `src/components/editor/top-bar.tsx`
- Create: `src/components/editor/toolbar.tsx`
- Create: `src/components/editor/canvas.tsx`
- Create: `src/components/editor/properties-panel.tsx`
- Create: `src/components/editor/slide-list.tsx`

- [ ] **Step 1: Create top-bar component**

```typescript
// src/components/editor/top-bar.tsx

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEditorStore } from '@/stores/editor-store';
import { Undo2, Redo2, Download } from 'lucide-react';

export function TopBar() {
  const { presentation, updateTitle, undo, redo, historyIndex, history } =
    useEditorStore();

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  return (
    <div className="flex h-14 items-center justify-between border-b bg-background px-4">
      <div className="flex items-center gap-2">
        <Input
          value={presentation.title}
          onChange={(e) => updateTitle(e.target.value)}
          className="h-8 w-64 border-none bg-transparent text-sm font-medium focus-visible:ring-1"
        />
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="h-4 w-4" />
        </Button>
        <div className="mx-2 h-6 w-px bg-border" />
        <Button variant="default" size="sm" className="gap-2">
          <Download className="h-4 w-4" />
          Export
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create toolbar component**

```typescript
// src/components/editor/toolbar.tsx

import { Button } from '@/components/ui/button';
import { useEditorStore, type Tool } from '@/stores/editor-store';
import {
  MousePointer2,
  Type,
  Square,
  Circle,
  Image,
  Triangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
  { id: 'select', icon: <MousePointer2 className="h-5 w-5" />, label: 'Select' },
  { id: 'text', icon: <Type className="h-5 w-5" />, label: 'Text' },
  { id: 'shape', icon: <Square className="h-5 w-5" />, label: 'Shape' },
  { id: 'image', icon: <Image className="h-5 w-5" />, label: 'Image' },
];

export function Toolbar() {
  const { tool, setTool } = useEditorStore();

  return (
    <div className="flex w-14 flex-col items-center gap-1 border-r bg-muted/30 py-2">
      {tools.map((t) => (
        <Button
          key={t.id}
          variant="ghost"
          size="icon"
          className={cn(
            'h-10 w-10',
            tool === t.id && 'bg-accent text-accent-foreground'
          )}
          onClick={() => setTool(t.id)}
          title={t.label}
        >
          {t.icon}
        </Button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create canvas placeholder component**

```typescript
// src/components/editor/canvas.tsx

import { useEditorStore } from '@/stores/editor-store';

export function Canvas() {
  const { getCurrentSlide } = useEditorStore();
  const currentSlide = getCurrentSlide();

  return (
    <div className="flex flex-1 items-center justify-center bg-muted/50 p-8">
      <div
        className="aspect-video w-full max-w-4xl rounded-lg shadow-lg"
        style={{
          backgroundColor:
            currentSlide?.background.type === 'solid'
              ? currentSlide.background.color
              : '#ffffff',
        }}
      >
        {/* Konva Stage will go here */}
        <div className="flex h-full items-center justify-center text-muted-foreground">
          Canvas Area (Konva Stage)
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create properties panel placeholder**

```typescript
// src/components/editor/properties-panel.tsx

import { useEditorStore } from '@/stores/editor-store';

export function PropertiesPanel() {
  const { selectedElementIds, getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  return (
    <div className="w-64 border-l bg-background p-4">
      <h3 className="mb-4 text-sm font-medium">Properties</h3>
      {selectedElementIds.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Select an element to edit its properties
        </p>
      ) : (
        <div className="text-sm">
          {selectedElements.length} element(s) selected
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Create slide list placeholder**

```typescript
// src/components/editor/slide-list.tsx

import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/stores/editor-store';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SlideList() {
  const { presentation, currentSlideId, setCurrentSlide, addSlide } =
    useEditorStore();

  return (
    <div className="flex h-28 items-center gap-2 overflow-x-auto border-t bg-muted/30 px-4">
      {presentation.slides.map((slide, index) => (
        <button
          key={slide.id}
          onClick={() => setCurrentSlide(slide.id)}
          className={cn(
            'relative h-20 w-36 flex-shrink-0 rounded-md border-2 transition-colors',
            currentSlideId === slide.id
              ? 'border-primary'
              : 'border-transparent hover:border-muted-foreground/30'
          )}
          style={{
            backgroundColor:
              slide.background.type === 'solid'
                ? slide.background.color
                : '#ffffff',
          }}
        >
          <span className="absolute bottom-1 left-1 text-xs text-muted-foreground">
            {index + 1}
          </span>
        </button>
      ))}
      <Button
        variant="outline"
        size="icon"
        className="h-20 w-36 flex-shrink-0"
        onClick={() => addSlide()}
      >
        <Plus className="h-5 w-5" />
      </Button>
    </div>
  );
}
```

- [ ] **Step 6: Create editor route page**

```typescript
// src/routes/editor.$id.tsx

import { createFileRoute } from '@tanstack/react-router';
import { TopBar } from '@/components/editor/top-bar';
import { Toolbar } from '@/components/editor/toolbar';
import { Canvas } from '@/components/editor/canvas';
import { PropertiesPanel } from '@/components/editor/properties-panel';
import { SlideList } from '@/components/editor/slide-list';

export const Route = createFileRoute('/editor/$id')({
  component: EditorPage,
});

function EditorPage() {
  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <Toolbar />
        <Canvas />
        <PropertiesPanel />
      </div>
      <SlideList />
    </div>
  );
}
```

- [ ] **Step 7: Verify compilation and run dev server**

Run: `bun run typecheck && bun run dev`
Expected: No type errors, dev server starts

- [ ] **Step 8: Test in browser**

Open: `http://localhost:3000/editor/test`
Expected: See editor layout with toolbar, canvas area, properties panel, and slide list

- [ ] **Step 9: Commit**

```bash
git add src/routes/editor.\$id.tsx src/components/editor/
git commit -m "feat: add editor layout shell with top-bar, toolbar, canvas, properties, slide-list"
```

---

## Chunk 2: Konva Canvas & Shape Elements

### Task 2.1: Setup Konva Stage

**Files:**
- Modify: `src/components/editor/canvas.tsx`

- [ ] **Step 1: Replace canvas placeholder with Konva Stage**

```typescript
// src/components/editor/canvas.tsx

import { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { useEditorStore } from '@/stores/editor-store';
import type Konva from 'konva';

const CANVAS_PADDING = 48;

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const { getCurrentSlide, clearSelection } = useEditorStore();
  const currentSlide = getCurrentSlide();

  // Calculate stage dimensions to fit container while maintaining 16:9
  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth - CANVAS_PADDING * 2;
      const containerHeight = containerRef.current.clientHeight - CANVAS_PADDING * 2;

      const aspectRatio = 16 / 9;
      let width = containerWidth;
      let height = width / aspectRatio;

      if (height > containerHeight) {
        height = containerHeight;
        width = height * aspectRatio;
      }

      setDimensions({ width, height });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    // Click on empty area clears selection
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const backgroundColor =
    currentSlide?.background.type === 'solid'
      ? currentSlide.background.color
      : '#ffffff';

  return (
    <div
      ref={containerRef}
      className="flex flex-1 items-center justify-center bg-muted/50"
    >
      <div className="rounded-lg shadow-lg">
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          onClick={handleStageClick}
          style={{ borderRadius: '0.5rem', overflow: 'hidden' }}
        >
          <Layer>
            {/* Background */}
            <Rect
              x={0}
              y={0}
              width={dimensions.width}
              height={dimensions.height}
              fill={backgroundColor}
              listening={false}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify Konva renders**

Run: `bun run dev`
Open: `http://localhost:3000/editor/test`
Expected: White rectangle (slide background) visible in canvas area

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/canvas.tsx
git commit -m "feat: integrate Konva Stage with responsive dimensions"
```

---

### Task 2.2: Create Shape Node Component

**Files:**
- Create: `src/components/editor/elements/shape-node.tsx`

- [ ] **Step 1: Create shape node renderer**

```typescript
// src/components/editor/elements/shape-node.tsx

import { useRef, useEffect } from 'react';
import { Rect, Ellipse, RegularPolygon, Arrow, Line, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { ShapeElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';

interface ShapeNodeProps {
  element: ShapeElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function ShapeNode({
  element,
  isSelected,
  stageWidth,
  stageHeight,
}: ShapeNodeProps) {
  const shapeRef = useRef<Konva.Shape>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const { currentSlideId, selectElements, updateElement, pushHistory } =
    useEditorStore();

  // Convert percentage to pixels
  const x = element.position.x * stageWidth;
  const y = element.position.y * stageHeight;
  const width = element.size.width * stageWidth;
  const height = element.size.height * stageHeight;

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && transformerRef.current && shapeRef.current) {
      transformerRef.current.nodes([shapeRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, {
      position: {
        x: e.target.x() / stageWidth,
        y: e.target.y() / stageHeight,
      },
    });
  };

  const handleTransformEnd = () => {
    const node = shapeRef.current;
    if (!node) return;

    pushHistory();

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scale and apply to size
    node.scaleX(1);
    node.scaleY(1);

    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / stageWidth,
        y: node.y() / stageHeight,
      },
      size: {
        width: (node.width() * scaleX) / stageWidth,
        height: (node.height() * scaleY) / stageHeight,
      },
      rotation: node.rotation(),
    });
  };

  const commonProps = {
    ref: shapeRef as any,
    x,
    y,
    rotation: element.rotation,
    opacity: element.opacity,
    fill: element.style.fill,
    stroke: element.style.stroke,
    strokeWidth: element.style.strokeWidth,
    draggable: !element.locked,
    onClick: handleSelect,
    onTap: handleSelect,
    onDragEnd: handleDragEnd,
    onTransformEnd: handleTransformEnd,
  };

  const renderShape = () => {
    switch (element.shapeType) {
      case 'rectangle':
        return (
          <Rect
            {...commonProps}
            width={width}
            height={height}
            cornerRadius={element.style.cornerRadius || 0}
          />
        );
      case 'ellipse':
        return (
          <Ellipse
            {...commonProps}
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
            points={[0, height / 2, width, height / 2]}
            pointerLength={20}
            pointerWidth={20}
          />
        );
      case 'line':
        return (
          <Line
            {...commonProps}
            points={[0, 0, width, height]}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      {renderShape()}
      {isSelected && (
        <Transformer
          ref={transformerRef}
          rotateEnabled={true}
          enabledAnchors={[
            'top-left',
            'top-right',
            'bottom-left',
            'bottom-right',
            'middle-left',
            'middle-right',
            'top-center',
            'bottom-center',
          ]}
          boundBoxFunc={(oldBox, newBox) => {
            // Limit minimum size
            if (newBox.width < 20 || newBox.height < 20) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 2: Verify compilation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/elements/shape-node.tsx
git commit -m "feat: add ShapeNode component with transform support"
```

---

### Task 2.3: Integrate Shape Rendering in Canvas

**Files:**
- Modify: `src/components/editor/canvas.tsx`

- [ ] **Step 1: Update canvas to render shapes**

```typescript
// src/components/editor/canvas.tsx

import { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { useEditorStore } from '@/stores/editor-store';
import { ShapeNode } from './elements/shape-node';
import type Konva from 'konva';
import type { ShapeElement } from '@/lib/document/types';

const CANVAS_PADDING = 48;

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const { getCurrentSlide, selectedElementIds, clearSelection } = useEditorStore();
  const currentSlide = getCurrentSlide();

  // Calculate stage dimensions to fit container while maintaining 16:9
  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth - CANVAS_PADDING * 2;
      const containerHeight = containerRef.current.clientHeight - CANVAS_PADDING * 2;

      const aspectRatio = 16 / 9;
      let width = containerWidth;
      let height = width / aspectRatio;

      if (height > containerHeight) {
        height = containerHeight;
        width = height * aspectRatio;
      }

      setDimensions({ width, height });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const backgroundColor =
    currentSlide?.background.type === 'solid'
      ? currentSlide.background.color
      : '#ffffff';

  // Sort elements by zIndex
  const sortedElements = [...(currentSlide?.elements || [])].sort(
    (a, b) => a.zIndex - b.zIndex
  );

  return (
    <div
      ref={containerRef}
      className="flex flex-1 items-center justify-center bg-muted/50"
    >
      <div className="rounded-lg shadow-lg">
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          onClick={handleStageClick}
          style={{ borderRadius: '0.5rem', overflow: 'hidden' }}
        >
          <Layer>
            {/* Background */}
            <Rect
              x={0}
              y={0}
              width={dimensions.width}
              height={dimensions.height}
              fill={backgroundColor}
              listening={false}
            />

            {/* Elements */}
            {sortedElements.map((element) => {
              if (element.type === 'shape') {
                return (
                  <ShapeNode
                    key={element.id}
                    element={element as ShapeElement}
                    isSelected={selectedElementIds.includes(element.id)}
                    stageWidth={dimensions.width}
                    stageHeight={dimensions.height}
                  />
                );
              }
              return null;
            })}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify compilation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/canvas.tsx
git commit -m "feat: integrate ShapeNode rendering in canvas"
```

---

### Task 2.4: Add Shape Tools to Toolbar

**Files:**
- Modify: `src/components/editor/toolbar.tsx`

- [ ] **Step 1: Update toolbar with shape adding functionality**

```typescript
// src/components/editor/toolbar.tsx

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useEditorStore, type Tool } from '@/stores/editor-store';
import { createShapeElement } from '@/lib/document/defaults';
import type { ShapeType } from '@/lib/document/types';
import {
  MousePointer2,
  Type,
  Square,
  Circle,
  Image,
  Triangle,
  ArrowRight,
  Minus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
  { id: 'select', icon: <MousePointer2 className="h-5 w-5" />, label: 'Select' },
  { id: 'text', icon: <Type className="h-5 w-5" />, label: 'Text' },
];

const shapes: { type: ShapeType; icon: React.ReactNode; label: string }[] = [
  { type: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle' },
  { type: 'ellipse', icon: <Circle className="h-4 w-4" />, label: 'Ellipse' },
  { type: 'triangle', icon: <Triangle className="h-4 w-4" />, label: 'Triangle' },
  { type: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow' },
  { type: 'line', icon: <Minus className="h-4 w-4" />, label: 'Line' },
];

export function Toolbar() {
  const { tool, setTool, currentSlideId, addElement, pushHistory } =
    useEditorStore();

  const handleAddShape = (shapeType: ShapeType) => {
    pushHistory();
    const element = createShapeElement(shapeType);
    addElement(currentSlideId, element);
    setTool('select');
  };

  return (
    <div className="flex w-14 flex-col items-center gap-1 border-r bg-muted/30 py-2">
      {tools.map((t) => (
        <Button
          key={t.id}
          variant="ghost"
          size="icon"
          className={cn(
            'h-10 w-10',
            tool === t.id && 'bg-accent text-accent-foreground'
          )}
          onClick={() => setTool(t.id)}
          title={t.label}
        >
          {t.icon}
        </Button>
      ))}

      {/* Shapes Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              'h-10 w-10',
              tool === 'shape' && 'bg-accent text-accent-foreground'
            )}
            title="Shapes"
          >
            <Square className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          {shapes.map((shape) => (
            <DropdownMenuItem
              key={shape.type}
              onClick={() => handleAddShape(shape.type)}
              className="gap-2"
            >
              {shape.icon}
              {shape.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Image Upload */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'image' && 'bg-accent text-accent-foreground'
        )}
        onClick={() => setTool('image')}
        title="Image"
      >
        <Image className="h-5 w-5" />
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Test shape creation**

Run: `bun run dev`
Open: `http://localhost:3000/editor/test`
Actions:
1. Click shape dropdown in toolbar
2. Click "Rectangle"
Expected: Blue rectangle appears on canvas, can be dragged and resized

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/toolbar.tsx
git commit -m "feat: add shape tools dropdown to toolbar"
```

---

### Task 2.5: Create Shape Properties Panel

**Files:**
- Create: `src/components/properties/shape-properties.tsx`
- Modify: `src/components/editor/properties-panel.tsx`

- [ ] **Step 1: Create shape properties editor**

```typescript
// src/components/properties/shape-properties.tsx

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { useEditorStore } from '@/stores/editor-store';
import type { ShapeElement } from '@/lib/document/types';

interface ShapePropertiesProps {
  element: ShapeElement;
}

export function ShapeProperties({ element }: ShapePropertiesProps) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<ShapeElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<ShapeElement>) => {
    pushHistory();
    handleChange(updates);
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Position
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">X (%)</Label>
            <Input
              type="number"
              value={Math.round(element.position.x * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  position: {
                    ...element.position,
                    x: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={0}
              max={100}
            />
          </div>
          <div>
            <Label className="text-xs">Y (%)</Label>
            <Input
              type="number"
              value={Math.round(element.position.y * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  position: {
                    ...element.position,
                    y: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={0}
              max={100}
            />
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Size
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Width (%)</Label>
            <Input
              type="number"
              value={Math.round(element.size.width * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  size: {
                    ...element.size,
                    width: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={1}
              max={100}
            />
          </div>
          <div>
            <Label className="text-xs">Height (%)</Label>
            <Input
              type="number"
              value={Math.round(element.size.height * 100)}
              onChange={(e) =>
                handleChangeWithHistory({
                  size: {
                    ...element.size,
                    height: Number(e.target.value) / 100,
                  },
                })
              }
              className="h-8"
              min={1}
              max={100}
            />
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Style
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Fill Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={element.style.fill}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, fill: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={element.style.fill}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, fill: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Stroke Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={element.style.stroke}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, stroke: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={element.style.stroke}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, stroke: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Stroke Width</Label>
            <Slider
              value={[element.style.strokeWidth]}
              onValueChange={([value]) =>
                handleChange({
                  style: { ...element.style, strokeWidth: value },
                })
              }
              onValueCommit={() => pushHistory()}
              min={0}
              max={20}
              step={1}
              className="mt-2"
            />
          </div>

          <div>
            <Label className="text-xs">Opacity</Label>
            <Slider
              value={[element.opacity * 100]}
              onValueChange={([value]) =>
                handleChange({ opacity: value / 100 })
              }
              onValueCommit={() => pushHistory()}
              min={0}
              max={100}
              step={1}
              className="mt-2"
            />
          </div>

          {element.shapeType === 'rectangle' && (
            <div>
              <Label className="text-xs">Corner Radius</Label>
              <Slider
                value={[element.style.cornerRadius || 0]}
                onValueChange={([value]) =>
                  handleChange({
                    style: { ...element.style, cornerRadius: value },
                  })
                }
                onValueCommit={() => pushHistory()}
                min={0}
                max={50}
                step={1}
                className="mt-2"
              />
            </div>
          )}
        </div>
      </div>

      <div>
        <Label className="text-xs">Rotation</Label>
        <Input
          type="number"
          value={Math.round(element.rotation)}
          onChange={(e) =>
            handleChangeWithHistory({ rotation: Number(e.target.value) })
          }
          className="h-8"
          min={0}
          max={360}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update properties panel to use shape properties**

```typescript
// src/components/editor/properties-panel.tsx

import { useEditorStore } from '@/stores/editor-store';
import { ShapeProperties } from '@/components/properties/shape-properties';
import type { ShapeElement } from '@/lib/document/types';

export function PropertiesPanel() {
  const { selectedElementIds, getSelectedElements } = useEditorStore();
  const selectedElements = getSelectedElements();

  const renderProperties = () => {
    if (selectedElements.length === 0) {
      return (
        <p className="text-sm text-muted-foreground">
          Select an element to edit its properties
        </p>
      );
    }

    if (selectedElements.length > 1) {
      return (
        <p className="text-sm text-muted-foreground">
          {selectedElements.length} elements selected
        </p>
      );
    }

    const element = selectedElements[0];

    switch (element.type) {
      case 'shape':
        return <ShapeProperties element={element as ShapeElement} />;
      case 'text':
        return <p className="text-sm text-muted-foreground">Text properties coming soon</p>;
      case 'image':
        return <p className="text-sm text-muted-foreground">Image properties coming soon</p>;
      default:
        return null;
    }
  };

  return (
    <div className="w-64 overflow-y-auto border-l bg-background p-4">
      <h3 className="mb-4 text-sm font-medium">Properties</h3>
      {renderProperties()}
    </div>
  );
}
```

- [ ] **Step 3: Test shape properties**

Run: `bun run dev`
Actions:
1. Add a rectangle
2. Select it
3. Change fill color, stroke, opacity
Expected: Shape updates in real-time

- [ ] **Step 4: Commit**

```bash
git add src/components/properties/shape-properties.tsx src/components/editor/properties-panel.tsx
git commit -m "feat: add shape properties panel"
```

---

## Chunk 3: Text Elements

### Task 3.1: Create Text Node Component

**Files:**
- Create: `src/components/editor/elements/text-node.tsx`

- [ ] **Step 1: Create text node with editing support**

```typescript
// src/components/editor/elements/text-node.tsx

import { useRef, useEffect, useState } from 'react';
import { Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { TextElement } from '@/lib/document/types';
import { useEditorStore } from '@/stores/editor-store';

interface TextNodeProps {
  element: TextElement;
  isSelected: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function TextNode({
  element,
  isSelected,
  stageWidth,
  stageHeight,
}: TextNodeProps) {
  const textRef = useRef<Konva.Text>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { currentSlideId, selectElements, updateElement, pushHistory } =
    useEditorStore();

  // Convert percentage to pixels
  const x = element.position.x * stageWidth;
  const y = element.position.y * stageHeight;
  const width = element.size.width * stageWidth;
  const fontSize = element.style.fontSize * (stageHeight / 1080); // Scale font size

  // Attach transformer when selected
  useEffect(() => {
    if (isSelected && !isEditing && transformerRef.current && textRef.current) {
      transformerRef.current.nodes([textRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, isEditing]);

  const handleSelect = () => {
    selectElements([element.id]);
  };

  const handleDblClick = () => {
    setIsEditing(true);
    const textNode = textRef.current;
    if (!textNode) return;

    const stage = textNode.getStage();
    if (!stage) return;

    // Hide text node while editing
    textNode.hide();

    // Get position relative to stage container
    const textPosition = textNode.absolutePosition();
    const stageContainer = stage.container();
    const stageRect = stageContainer.getBoundingClientRect();

    // Create textarea overlay
    const textarea = document.createElement('textarea');
    stageContainer.appendChild(textarea);

    textarea.value = element.content;
    textarea.style.position = 'absolute';
    textarea.style.top = `${textPosition.y}px`;
    textarea.style.left = `${textPosition.x}px`;
    textarea.style.width = `${width}px`;
    textarea.style.fontSize = `${fontSize}px`;
    textarea.style.fontFamily = element.style.fontFamily;
    textarea.style.fontWeight = String(element.style.fontWeight);
    textarea.style.color = element.style.color;
    textarea.style.textAlign = element.style.align;
    textarea.style.lineHeight = String(element.style.lineHeight);
    textarea.style.border = '2px solid #3b82f6';
    textarea.style.borderRadius = '4px';
    textarea.style.padding = '4px';
    textarea.style.margin = '0';
    textarea.style.overflow = 'hidden';
    textarea.style.background = 'transparent';
    textarea.style.outline = 'none';
    textarea.style.resize = 'none';
    textarea.style.transformOrigin = 'left top';
    textarea.style.transform = `rotate(${element.rotation}deg)`;

    textarea.focus();
    textarea.select();

    const handleBlur = () => {
      pushHistory();
      updateElement(currentSlideId, element.id, {
        content: textarea.value,
      });
      textarea.remove();
      textNode.show();
      setIsEditing(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        textarea.blur();
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        textarea.blur();
      }
    };

    textarea.addEventListener('blur', handleBlur);
    textarea.addEventListener('keydown', handleKeyDown);
  };

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    pushHistory();
    updateElement(currentSlideId, element.id, {
      position: {
        x: e.target.x() / stageWidth,
        y: e.target.y() / stageHeight,
      },
    });
  };

  const handleTransformEnd = () => {
    const node = textRef.current;
    if (!node) return;

    pushHistory();

    const scaleX = node.scaleX();

    node.scaleX(1);
    node.scaleY(1);

    updateElement(currentSlideId, element.id, {
      position: {
        x: node.x() / stageWidth,
        y: node.y() / stageHeight,
      },
      size: {
        ...element.size,
        width: (node.width() * scaleX) / stageWidth,
      },
      rotation: node.rotation(),
    });
  };

  return (
    <>
      <Text
        ref={textRef}
        x={x}
        y={y}
        width={width}
        text={element.content}
        fontSize={fontSize}
        fontFamily={element.style.fontFamily}
        fontStyle={element.style.fontWeight >= 600 ? 'bold' : 'normal'}
        fill={element.style.color}
        align={element.style.align}
        lineHeight={element.style.lineHeight}
        rotation={element.rotation}
        opacity={element.opacity}
        draggable={!element.locked}
        onClick={handleSelect}
        onTap={handleSelect}
        onDblClick={handleDblClick}
        onDblTap={handleDblClick}
        onDragEnd={handleDragEnd}
        onTransformEnd={handleTransformEnd}
      />
      {isSelected && !isEditing && (
        <Transformer
          ref={transformerRef}
          rotateEnabled={true}
          enabledAnchors={['middle-left', 'middle-right']}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 50) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 2: Verify compilation**

Run: `bun run typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/elements/text-node.tsx
git commit -m "feat: add TextNode component with inline editing"
```

---

### Task 3.2: Integrate Text Node in Canvas

**Files:**
- Modify: `src/components/editor/canvas.tsx`

- [ ] **Step 1: Add text rendering to canvas**

```typescript
// src/components/editor/canvas.tsx

import { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';
import { useEditorStore } from '@/stores/editor-store';
import { ShapeNode } from './elements/shape-node';
import { TextNode } from './elements/text-node';
import type Konva from 'konva';
import type { ShapeElement, TextElement } from '@/lib/document/types';

const CANVAS_PADDING = 48;

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const { getCurrentSlide, selectedElementIds, clearSelection } = useEditorStore();
  const currentSlide = getCurrentSlide();

  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.clientWidth - CANVAS_PADDING * 2;
      const containerHeight = containerRef.current.clientHeight - CANVAS_PADDING * 2;

      const aspectRatio = 16 / 9;
      let width = containerWidth;
      let height = width / aspectRatio;

      if (height > containerHeight) {
        height = containerHeight;
        width = height * aspectRatio;
      }

      setDimensions({ width, height });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.target === e.target.getStage()) {
      clearSelection();
    }
  };

  const backgroundColor =
    currentSlide?.background.type === 'solid'
      ? currentSlide.background.color
      : '#ffffff';

  const sortedElements = [...(currentSlide?.elements || [])].sort(
    (a, b) => a.zIndex - b.zIndex
  );

  return (
    <div
      ref={containerRef}
      className="flex flex-1 items-center justify-center bg-muted/50"
    >
      <div className="rounded-lg shadow-lg">
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          onClick={handleStageClick}
          style={{ borderRadius: '0.5rem', overflow: 'hidden' }}
        >
          <Layer>
            <Rect
              x={0}
              y={0}
              width={dimensions.width}
              height={dimensions.height}
              fill={backgroundColor}
              listening={false}
            />

            {sortedElements.map((element) => {
              const isSelected = selectedElementIds.includes(element.id);

              switch (element.type) {
                case 'shape':
                  return (
                    <ShapeNode
                      key={element.id}
                      element={element as ShapeElement}
                      isSelected={isSelected}
                      stageWidth={dimensions.width}
                      stageHeight={dimensions.height}
                    />
                  );
                case 'text':
                  return (
                    <TextNode
                      key={element.id}
                      element={element as TextElement}
                      isSelected={isSelected}
                      stageWidth={dimensions.width}
                      stageHeight={dimensions.height}
                    />
                  );
                default:
                  return null;
              }
            })}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update toolbar with text creation**

Replace `src/components/editor/toolbar.tsx` with:

```typescript
// src/components/editor/toolbar.tsx

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useEditorStore, type Tool } from '@/stores/editor-store';
import { createShapeElement, createTextElement } from '@/lib/document/defaults';
import type { ShapeType } from '@/lib/document/types';
import {
  MousePointer2,
  Type,
  Square,
  Circle,
  Image,
  Triangle,
  ArrowRight,
  Minus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const shapes: { type: ShapeType; icon: React.ReactNode; label: string }[] = [
  { type: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle' },
  { type: 'ellipse', icon: <Circle className="h-4 w-4" />, label: 'Ellipse' },
  { type: 'triangle', icon: <Triangle className="h-4 w-4" />, label: 'Triangle' },
  { type: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow' },
  { type: 'line', icon: <Minus className="h-4 w-4" />, label: 'Line' },
];

export function Toolbar() {
  const { tool, setTool, currentSlideId, addElement, pushHistory } =
    useEditorStore();

  const handleAddShape = (shapeType: ShapeType) => {
    pushHistory();
    const element = createShapeElement(shapeType);
    addElement(currentSlideId, element);
    setTool('select');
  };

  const handleAddText = () => {
    pushHistory();
    const element = createTextElement();
    addElement(currentSlideId, element);
    setTool('select');
  };

  return (
    <div className="flex w-14 flex-col items-center gap-1 border-r bg-muted/30 py-2">
      {/* Select Tool */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'select' && 'bg-accent text-accent-foreground'
        )}
        onClick={() => setTool('select')}
        title="Select (V)"
      >
        <MousePointer2 className="h-5 w-5" />
      </Button>

      {/* Text Tool */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'text' && 'bg-accent text-accent-foreground'
        )}
        onClick={handleAddText}
        title="Text (T)"
      >
        <Type className="h-5 w-5" />
      </Button>

      {/* Shapes Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              'h-10 w-10',
              tool === 'shape' && 'bg-accent text-accent-foreground'
            )}
            title="Shapes"
          >
            <Square className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          {shapes.map((shape) => (
            <DropdownMenuItem
              key={shape.type}
              onClick={() => handleAddShape(shape.type)}
              className="gap-2"
            >
              {shape.icon}
              {shape.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Image Upload */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          'h-10 w-10',
          tool === 'image' && 'bg-accent text-accent-foreground'
        )}
        onClick={() => setTool('image')}
        title="Image"
      >
        <Image className="h-5 w-5" />
      </Button>
    </div>
  );
}
```

- [ ] **Step 3: Test text creation**

Run: `bun run dev`
Open: `http://localhost:3000/editor/test`
Actions:
1. Click the Text tool (T icon)
Expected: Text element appears on canvas with "Double-click to edit"
2. Double-click the text
Expected: Textarea overlay appears for editing

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/canvas.tsx src/components/editor/toolbar.tsx
git commit -m "feat: integrate text elements in canvas"
```

---

### Task 3.3: Create Text Properties Panel

**Files:**
- Create: `src/components/properties/text-properties.tsx`
- Modify: `src/components/editor/properties-panel.tsx`

- [ ] **Step 1: Create text properties editor**

```typescript
// src/components/properties/text-properties.tsx

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useEditorStore } from '@/stores/editor-store';
import type { TextElement } from '@/lib/document/types';
import { AlignLeft, AlignCenter, AlignRight, Bold } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TextPropertiesProps {
  element: TextElement;
}

const fonts = [
  'Figtree Variable',
  'Geist Variable',
  'Arial',
  'Helvetica',
  'Times New Roman',
  'Georgia',
  'Verdana',
];

export function TextProperties({ element }: TextPropertiesProps) {
  const { currentSlideId, updateElement, pushHistory } = useEditorStore();

  const handleChange = (updates: Partial<TextElement>) => {
    updateElement(currentSlideId, element.id, updates);
  };

  const handleChangeWithHistory = (updates: Partial<TextElement>) => {
    pushHistory();
    handleChange(updates);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs">Content</Label>
        <Input
          value={element.content}
          onChange={(e) =>
            handleChange({ content: e.target.value })
          }
          onBlur={() => pushHistory()}
          className="h-8"
        />
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          Typography
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Font Family</Label>
            <Select
              value={element.style.fontFamily}
              onValueChange={(value) =>
                handleChangeWithHistory({
                  style: { ...element.style, fontFamily: value },
                })
              }
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {fonts.map((font) => (
                  <SelectItem key={font} value={font}>
                    <span style={{ fontFamily: font }}>{font}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Font Size</Label>
              <Input
                type="number"
                value={element.style.fontSize}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, fontSize: Number(e.target.value) },
                  })
                }
                className="h-8"
                min={8}
                max={200}
              />
            </div>
            <div>
              <Label className="text-xs">Weight</Label>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  'h-8 w-full',
                  element.style.fontWeight >= 600 && 'bg-accent'
                )}
                onClick={() =>
                  handleChangeWithHistory({
                    style: {
                      ...element.style,
                      fontWeight: element.style.fontWeight >= 600 ? 400 : 700,
                    },
                  })
                }
              >
                <Bold className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div>
            <Label className="text-xs">Alignment</Label>
            <div className="mt-1 flex gap-1">
              {[
                { value: 'left', icon: AlignLeft },
                { value: 'center', icon: AlignCenter },
                { value: 'right', icon: AlignRight },
              ].map(({ value, icon: Icon }) => (
                <Button
                  key={value}
                  variant="outline"
                  size="sm"
                  className={cn(
                    'h-8 flex-1',
                    element.style.align === value && 'bg-accent'
                  )}
                  onClick={() =>
                    handleChangeWithHistory({
                      style: {
                        ...element.style,
                        align: value as 'left' | 'center' | 'right',
                      },
                    })
                  }
                >
                  <Icon className="h-4 w-4" />
                </Button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs">Color</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={element.style.color}
                onChange={(e) =>
                  handleChangeWithHistory({
                    style: { ...element.style, color: e.target.value },
                  })
                }
                className="h-8 w-12 p-1"
              />
              <Input
                type="text"
                value={element.style.color}
                onChange={(e) =>
                  handleChange({
                    style: { ...element.style, color: e.target.value },
                  })
                }
                className="h-8 flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Line Height</Label>
            <Slider
              value={[element.style.lineHeight * 100]}
              onValueChange={([value]) =>
                handleChange({
                  style: { ...element.style, lineHeight: value / 100 },
                })
              }
              onValueCommit={() => pushHistory()}
              min={100}
              max={300}
              step={10}
              className="mt-2"
            />
          </div>
        </div>
      </div>

      <div>
        <Label className="text-xs">Opacity</Label>
        <Slider
          value={[element.opacity * 100]}
          onValueChange={([value]) =>
            handleChange({ opacity: value / 100 })
          }
          onValueCommit={() => pushHistory()}
          min={0}
          max={100}
          step={1}
          className="mt-2"
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update properties panel**

```typescript
// src/components/editor/properties-panel.tsx - update import and switch case

import { TextProperties } from '@/components/properties/text-properties';
import type { TextElement } from '@/lib/document/types';

// In switch statement:
case 'text':
  return <TextProperties element={element as TextElement} />;
```

- [ ] **Step 3: Commit**

```bash
git add src/components/properties/text-properties.tsx src/components/editor/properties-panel.tsx
git commit -m "feat: add text properties panel"
```

---

## Chunk 4: Images, Multi-slide, Keyboard, Export

_(Chunk 4 akan berisi tasks untuk Image elements, Multi-slide management, Keyboard shortcuts, dan Export functionality. Untuk menjaga plan tetap manageable, saya akan melanjutkan di chunk terpisah setelah Chunk 1-3 di-review dan approved.)_

---

**End of Chunk 1-3**

---
