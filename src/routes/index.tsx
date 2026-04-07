// src/routes/index.tsx

import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, FileText, Trash2, Upload } from 'lucide-react';
import { useEffect, useState, useRef, useCallback } from 'react';
import { listPresentations, deletePresentation, savePresentation } from '@/lib/persistence/indexed-db';
import { createDefaultPresentation } from '@/lib/document/defaults';
import type { Presentation } from '@/lib/document/types';
import { importPptx } from '@/lib/import/pptx-importer';
import { showToast } from '@/hooks/use-toast';
import { ToastContainer } from '@/components/ui/toast';

export const Route = createFileRoute('/')({ component: HomePage });

function HomePage() {
  const navigate = useNavigate();
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadPresentations();
  }, []);

  const loadPresentations = async () => {
    setLoading(true);
    const list = await listPresentations();
    setPresentations(list);
    setLoading(false);
  };

  const handleCreate = async () => {
    const newPresentation = createDefaultPresentation();
    await savePresentation(newPresentation);
    navigate({ to: '/editor/$id', params: { id: newPresentation.id } });
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this presentation?')) {
      await deletePresentation(id);
      loadPresentations();
    }
  };

  const handleOpen = (id: string) => {
    navigate({ to: '/editor/$id', params: { id } });
  };

  const handleImport = useCallback(async (file: File) => {
    if (!file.name.endsWith('.pptx')) {
      showToast('Please select a .pptx file', 'error');
      return;
    }

    setIsImporting(true);
    try {
      const { presentation, warnings } = await importPptx(file);
      await savePresentation(presentation);

      if (warnings.length > 0) {
        const counts: Record<string, number> = {};
        warnings.forEach((w) => {
          const key = w.elementType || w.type;
          counts[key] = (counts[key] || 0) + 1;
        });
        const summary = Object.entries(counts)
          .map(([type, count]) => `${count} ${type}${count > 1 ? 's' : ''}`)
          .join(', ');
        showToast(`Imported with skipped elements: ${summary}`, 'warning');
      } else {
        showToast('Presentation imported successfully', 'success');
      }

      navigate({ to: '/editor/$id', params: { id: presentation.id } });
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to import file',
        'error'
      );
    } finally {
      setIsImporting(false);
    }
  }, [navigate]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImport(file);
    e.target.value = '';
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImport(file);
  }, [handleImport]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  return (
    <div
      className="container relative mx-auto max-w-4xl py-8"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10">
          <p className="text-lg font-medium text-primary">Drop .pptx file here</p>
        </div>
      )}

      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Presentations</h1>
          <p className="text-muted-foreground">Create and manage your presentations</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pptx"
            onChange={handleFileSelect}
            className="hidden"
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            variant="outline"
          >
            <Upload className="mr-2 h-4 w-4" />
            {isImporting ? 'Importing...' : 'Import PPTX'}
          </Button>
          <Button onClick={handleCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            New Presentation
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : presentations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="mb-4 text-muted-foreground">No presentations yet</p>
            <Button onClick={handleCreate} className="gap-2">
              <Plus className="h-4 w-4" />
              Create your first presentation
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {presentations.map((p) => (
            <Card
              key={p.id}
              className="cursor-pointer transition-colors hover:bg-muted/50"
              onClick={() => handleOpen(p.id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base">{p.title}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => handleDelete(p.id, e)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <CardDescription>
                  {p.slides.length} slide{p.slides.length !== 1 ? 's' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Updated {new Date(p.meta.updatedAt).toLocaleDateString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
