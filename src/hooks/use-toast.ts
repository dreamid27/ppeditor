// src/hooks/use-toast.ts

import { useState, useCallback, useEffect } from 'react';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'warning' | 'error';
}

let toastId = 0;

const toastListeners: Set<(toasts: Toast[]) => void> = new Set();
let currentToasts: Toast[] = [];

function notifyListeners() {
  toastListeners.forEach((listener) => listener([...currentToasts]));
}

export function showToast(message: string, type: Toast['type'] = 'success') {
  const id = String(++toastId);
  currentToasts = [...currentToasts, { id, message, type }];
  notifyListeners();

  // Auto-dismiss after 5 seconds
  setTimeout(() => {
    currentToasts = currentToasts.filter((t) => t.id !== id);
    notifyListeners();
  }, 5000);
}

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>(currentToasts);

  useEffect(() => {
    toastListeners.add(setToasts);
    return () => {
      toastListeners.delete(setToasts);
    };
  }, []);

  const dismiss = useCallback((id: string) => {
    currentToasts = currentToasts.filter((t) => t.id !== id);
    notifyListeners();
  }, []);

  return { toasts, dismiss };
}
