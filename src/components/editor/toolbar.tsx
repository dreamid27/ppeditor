// src/components/editor/toolbar.tsx

import { Button } from '@/components/ui/button';
import { useEditorStore, type Tool } from '@/stores/editor-store';
import {
  MousePointer2,
  Type,
  Square,
  Image,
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
