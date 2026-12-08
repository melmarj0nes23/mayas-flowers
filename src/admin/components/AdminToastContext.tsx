import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type AdminToastVariant = 'success' | 'error' | 'info';

interface AdminToastItem {
  id: string;
  message: string;
  variant: AdminToastVariant;
}

interface AdminToastContextValue {
  showToast: (message: string, variant?: AdminToastVariant) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const AdminToastContext = createContext<AdminToastContextValue | null>(null);

export function AdminToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: AdminToastVariant = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 3600);
    },
    [dismiss]
  );

  const value = useMemo<AdminToastContextValue>(
    () => ({
      showToast,
      success: (message) => showToast(message, 'success'),
      error: (message) => showToast(message, 'error'),
      info: (message) => showToast(message, 'info'),
    }),
    [showToast]
  );

  return (
    <AdminToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Admin notifications"
          className="fixed bottom-4 right-4 left-4 sm:left-auto z-[70] flex flex-col gap-2 sm:w-88 pointer-events-none"
        >
          {toasts.map((toast) => {
            const isError = toast.variant === 'error';
            const isSuccess = toast.variant === 'success';
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 border shadow-lg text-xs sm:text-sm transition-all ${
                  isError
                    ? 'bg-[#FDF5F4] border-[#E2B9B4] text-[#8F4A43]'
                    : isSuccess
                      ? 'bg-[#493D36] border-[#493D36] text-[#F7F4EF]'
                      : 'bg-white border-[#C9AFA3] text-[#493D36]'
                }`}
              >
                {isError ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : isSuccess ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#C9AFA3]" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#777C68]" />
                )}
                <span className="flex-1 leading-snug">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="opacity-70 hover:opacity-100 shrink-0 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </AdminToastContext.Provider>
  );
}

export function useAdminToast(): AdminToastContextValue {
  const ctx = useContext(AdminToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
}
