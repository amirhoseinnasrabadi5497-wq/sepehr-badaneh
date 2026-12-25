"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface ToastEntry {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  toast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<ToastEntry[]>([]);

  const toast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = nextToastId++;
    setEntries((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        className="pointer-events-none fixed bottom-5 start-5 z-[120] flex flex-col gap-2.5"
        aria-live="polite"
      >
        <AnimatePresence>
          {entries.map((e) => (
            <motion.div
              key={e.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="flex max-w-sm items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-[#0f172a] shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)]"
            >
              {e.kind === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10b981]" />
              )}
              {e.kind === "error" && (
                <AlertCircle className="h-4 w-4 shrink-0 text-[#ef4444]" />
              )}
              {e.kind === "info" && (
                <Info className="h-4 w-4 shrink-0 text-[#2563eb]" />
              )}
              <span>{e.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
