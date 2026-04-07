// src/routes/editor.$id.tsx

import { createFileRoute } from '@tanstack/react-router';
import { TopBar } from '@/components/editor/top-bar';
import { Toolbar } from '@/components/editor/toolbar';
import { Canvas } from '@/components/editor/canvas';
import { PropertiesPanel } from '@/components/editor/properties-panel';
import { SlideList } from '@/components/editor/slide-list';
import { useKeyboard } from '@/hooks/use-keyboard';

export const Route = createFileRoute('/editor/$id')({
  component: EditorPage,
});

function EditorPage() {
  useKeyboard();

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
