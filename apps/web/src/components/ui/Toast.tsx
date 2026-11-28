import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";

const VISIBLE_MS = 3000;
const EXIT_MS = 200;

export type ToastAction = { label: string; onClick: () => void };

interface ToastContextValue {
  showToast: (message: string, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [action, setAction] = useState<ToastAction | null>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };

  const showToast = useCallback((text: string, nextAction?: ToastAction) => {
    clearTimers();
    setMessage(text);
    setAction(nextAction ?? null);
    setVisible(false);

    timers.current.push(
      window.setTimeout(() => setVisible(true), 20),
      window.setTimeout(() => setVisible(false), VISIBLE_MS),
      window.setTimeout(() => setMessage(null), VISIBLE_MS + EXIT_MS),
    );
  }, []);

  useEffect(() => clearTimers, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {message &&
        createPortal(
          <div
            dir="rtl"
            className="pointer-events-none fixed inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
          >
            <div
              role="status"
              aria-live="polite"
              className={`flex items-center gap-3 rounded-2xl bg-[rgba(20,20,26,0.94)] px-4 py-3 text-[13px] font-semibold leading-5 text-[#F2F2F5] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_rgba(20,20,26,0.14)] transition-all duration-200 ease-out ${
                visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
              }`}
            >
              <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{message}</span>
              {action && (
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    setVisible(false);
                    setMessage(null);
                    action.onClick();
                  }}
                  className="pointer-events-auto cursor-pointer font-bold text-show-accent"
                >
                  {action.label}
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}