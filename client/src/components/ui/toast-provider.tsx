import React, { createContext, useContext, useState, useCallback } from 'react';

interface ToastProps {
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

interface Toast extends ToastProps {
  id: string;
}

interface ToastContextType {
  toast: (props: ToastProps) => void;
  dismiss: (id: string) => void;
  toasts: Toast[];
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback(({ title, description, variant = 'default' }: ToastProps) => {
    console.log('[🍞 Toast] Function called with:', { title, description, variant });
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: Toast = { id, title, description, variant };
    console.log('[🍞 Toast] Created toast:', newToast);
    
    setToasts(prev => {
      console.log('[🍞 Toast] Previous toasts:', prev);
      const updated = [...prev, newToast];
      console.log('[🍞 Toast] Updated toasts array:', updated);
      return updated;
    });
    
    // Auto-dismiss after 3 seconds
    setTimeout(() => {
      console.log('[🍞 Toast] Auto-dismissing toast:', id);
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  }, []);

  const dismiss = useCallback((toastId: string) => {
    setToasts(prev => prev.filter(t => t.id !== toastId));
  }, []);

  console.log('[🍞 Toast] Rendering provider, toasts count:', toasts.length, toasts);
  
  return (
    <ToastContext.Provider value={{ toast, dismiss, toasts }}>
      {children}
      {/* Render toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-[9999] space-y-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`
                min-w-[300px] rounded-lg border p-4 shadow-lg transition-all duration-300
                ${toast.variant === 'destructive' 
                  ? 'bg-red-50 border-red-200 text-red-900' 
                  : 'bg-green-50 border-green-200 text-green-900'
                }
              `}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="font-semibold">{toast.title}</div>
                  {toast.description && (
                    <div className="text-sm mt-1 opacity-90">{toast.description}</div>
                  )}
                </div>
                <button
                  onClick={() => dismiss(toast.id)}
                  className="ml-4 text-lg leading-none hover:opacity-70"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

// Export from hooks directory for compatibility
export { useToast as default };