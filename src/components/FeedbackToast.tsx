"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type TipoToast = "sucesso" | "info" | "erro";

interface ToastItem {
  id: number;
  mensagem: string;
  tipo: TipoToast;
}

interface FeedbackContextValue {
  avisar: (mensagem: string, tipo?: TipoToast) => void;
}

const FeedbackContext = createContext<FeedbackContextValue>({ avisar: () => {} });

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef<Map<number, number>>(new Map());

  const remover = useCallback((id: number) => {
    setToasts((atual) => atual.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const avisar = useCallback(
    (mensagem: string, tipo: TipoToast = "sucesso") => {
      const id = ++seq.current;
      setToasts((atual) => [...atual.slice(-2), { id, mensagem, tipo }]);
      const timer = window.setTimeout(() => remover(id), tipo === "erro" ? 4500 : 3200);
      timers.current.set(id, timer);
    },
    [remover]
  );

  useEffect(() => {
    const ativos = timers.current;
    return () => {
      for (const timer of ativos.values()) window.clearTimeout(timer);
      ativos.clear();
    };
  }, []);

  return (
    <FeedbackContext.Provider value={{ avisar }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-3"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.tipo === "erro" ? "alert" : "status"}
              className={`anim-toast pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-lg ${
                toast.tipo === "erro"
                  ? "border-red-200 bg-red-950 text-white"
                  : "border-slate-800 bg-slate-900 text-white"
              }`}
            >
              {toast.tipo === "sucesso" ? (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="anim-check size-3.5"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </span>
              ) : toast.tipo === "erro" ? (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-red-500/25 text-red-300">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    className="size-3.5"
                  >
                    <path d="M12 8v5m0 3.5h.01" />
                  </svg>
                </span>
              ) : (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/15 text-slate-200">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    className="size-3.5"
                  >
                    <path d="M12 11v5m0-8h.01" />
                  </svg>
                </span>
              )}
              <span className="min-w-0 flex-1 leading-snug">{toast.mensagem}</span>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => remover(toast.id)}
                className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="size-3.5"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  return useContext(FeedbackContext);
}
