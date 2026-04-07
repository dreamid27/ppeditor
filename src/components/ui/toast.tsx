// src/components/ui/toast.tsx

import { useToast } from '@/hooks/use-toast';
import { X } from 'lucide-react';

export function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center gap-2 rounded-lg px-4 py-3 shadow-lg ${
            toast.type === 'success'
              ? 'bg-green-600 text-white'
              : toast.type === 'warning'
              ? 'bg-yellow-500 text-black'
              : 'bg-red-600 text-white'
          }`}
        >
          <span className="text-sm">{toast.message}</span>
          <button
            onClick={() => dismiss(toast.id)}
            className="ml-2 rounded p-1 hover:bg-black/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
