import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

type Tone = 'success' | 'error';
interface Toast { id: number; message: string; tone: Tone }
interface ToastApi { notify: (message: string, tone?: Tone) => void }

const ToastCtx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  const notify = useCallback((message: string, tone: Tone = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), 4200);
  }, []);

  return (
    <ToastCtx.Provider value={{ notify }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="anim-toast pointer-events-auto flex max-w-sm items-start gap-3 rounded-xl bg-forest-deep px-4 py-3 text-sm text-paper shadow-[0_12px_32px_-12px_rgba(23,32,28,0.55)]">
            {t.tone === 'success' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brass" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#e9a08f]" />}
            <span className="leading-snug">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="-mr-1 ml-1 rounded p-0.5 text-paper/60 hover:text-paper" aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
