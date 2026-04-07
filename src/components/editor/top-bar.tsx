// src/components/editor/top-bar.tsx

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useEditorStore } from '@/stores/editor-store';
import { Undo2, Redo2, Download, FileText, FileImage } from 'lucide-react';
import { exportToPptx } from '@/lib/export/pptx-exporter';

export function TopBar() {
  const { presentation, updateTitle, undo, redo, history, historyIndex } =
    useEditorStore();

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleExportPptx = async () => {
    const result = await exportToPptx(presentation);
    if (result.warnings.length > 0) {
      console.warn('Export warnings:', result.warnings);
      // Could show toast notification here if desired
    }
  };

  return (
    <div className="flex h-14 items-center justify-between border-b bg-background px-4">
      <div className="flex items-center gap-4">
        <Input
          value={presentation.title}
          onChange={(e) => updateTitle(e.target.value)}
          className="h-8 w-64 border-transparent bg-transparent hover:border-input focus:border-input"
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
        <DropdownMenu>
          <DropdownMenuTrigger
            render={(props) => (
              <Button variant="default" size="sm" className="gap-2" {...props}>
                <Download className="h-4 w-4" />
                Export
              </Button>
            )}
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportPptx} className="gap-2">
              <FileText className="h-4 w-4" />
              Export as PPTX
            </DropdownMenuItem>
            <DropdownMenuItem disabled className="gap-2">
              <FileImage className="h-4 w-4" />
              Export as PDF (coming soon)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
