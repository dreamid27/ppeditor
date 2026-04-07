// src/routes/editor.$id.tsx

import { useEffect } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { TopBar } from '@/components/editor/top-bar';
import { Toolbar } from '@/components/editor/toolbar';
import { Canvas } from '@/components/editor/canvas';
import { PropertiesPanel } from '@/components/editor/properties-panel';
import { SlideList } from '@/components/editor/slide-list';
import { useKeyboard } from '@/hooks/use-keyboard';
import { useEditorStore } from '@/stores/editor-store';

export const Route = createFileRoute('/editor/$id')({
  component: EditorPage,
});

function EditorPage() {
  const { id } = Route.useParams();
  const { loadFromStorage, saveToStorage } = useEditorStore();

  useKeyboard();

  // Load presentation on mount
  useEffect(() => {
    if (id && id !== 'new') {
      loadFromStorage(id);
    }
  }, [id, loadFromStorage]);

  // Auto-save every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      saveToStorage();
    }, 30000);
    return () => clearInterval(interval);
  }, [saveToStorage]);

  // Save on beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      saveToStorage();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveToStorage]);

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
