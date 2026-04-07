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
import { savePresentation, loadPresentation } from '@/lib/persistence/indexed-db';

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

  // Z-Index Ordering
  bringForward: (elementId: string) => void;
  sendBackward: (elementId: string) => void;
  bringToFront: (elementId: string) => void;
  sendToBack: (elementId: string) => void;

  // Tools
  setTool: (tool: Tool) => void;

  // History
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Persistence
  saveToStorage: () => Promise<void>;
  loadFromStorage: (id: string) => Promise<boolean>;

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

    // Z-Index Ordering Actions
    bringForward: (elementId) =>
      set((state) => {
        const slide = state.presentation.slides.find(
          (s) => s.id === state.currentSlideId
        );
        if (!slide) return;

        const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);
        const currentIndex = sortedElements.findIndex((e) => e.id === elementId);
        if (currentIndex === -1 || currentIndex === sortedElements.length - 1) return;

        // Swap zIndex with the next element
        const current = sortedElements[currentIndex];
        const next = sortedElements[currentIndex + 1];
        const tempZIndex = current.zIndex;
        current.zIndex = next.zIndex;
        next.zIndex = tempZIndex;

        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    sendBackward: (elementId) =>
      set((state) => {
        const slide = state.presentation.slides.find(
          (s) => s.id === state.currentSlideId
        );
        if (!slide) return;

        const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);
        const currentIndex = sortedElements.findIndex((e) => e.id === elementId);
        if (currentIndex === -1 || currentIndex === 0) return;

        // Swap zIndex with the previous element
        const current = sortedElements[currentIndex];
        const prev = sortedElements[currentIndex - 1];
        const tempZIndex = current.zIndex;
        current.zIndex = prev.zIndex;
        prev.zIndex = tempZIndex;

        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    bringToFront: (elementId) =>
      set((state) => {
        const slide = state.presentation.slides.find(
          (s) => s.id === state.currentSlideId
        );
        if (!slide) return;

        const element = slide.elements.find((e) => e.id === elementId);
        if (!element) return;

        const maxZIndex = Math.max(...slide.elements.map((e) => e.zIndex));
        if (element.zIndex === maxZIndex) return;

        element.zIndex = maxZIndex + 1;
        state.presentation.meta.updatedAt = new Date().toISOString();
      }),

    sendToBack: (elementId) =>
      set((state) => {
        const slide = state.presentation.slides.find(
          (s) => s.id === state.currentSlideId
        );
        if (!slide) return;

        const element = slide.elements.find((e) => e.id === elementId);
        if (!element) return;

        const minZIndex = Math.min(...slide.elements.map((e) => e.zIndex));
        if (element.zIndex === minZIndex) return;

        element.zIndex = minZIndex - 1;
        state.presentation.meta.updatedAt = new Date().toISOString();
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

    // Persistence Actions
    saveToStorage: async () => {
      const { presentation } = get();
      presentation.meta.updatedAt = new Date().toISOString();
      await savePresentation(presentation);
    },

    loadFromStorage: async (id: string) => {
      const presentation = await loadPresentation(id);
      if (presentation) {
        set((state) => {
          state.presentation = presentation;
          state.currentSlideId = presentation.slides[0]?.id ?? '';
          state.selectedElementIds = [];
          state.history = [presentation];
          state.historyIndex = 0;
        });
        return true;
      }
      return false;
    },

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
