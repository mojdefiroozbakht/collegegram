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
import { Check, Copy, Send } from "lucide-react";

const VISIBLE_MS = 3000;
const EXIT_MS = 200;

export type ToastAction = { label: ReactNode; onClick: () => void };
export type ToastOptions = { icon?: "check" | "copy" | "send"; widthClassName?: string };

interface ToastContextValue {
  showToast: (message: string, action?: ToastAction, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [action, setAction] = useState<ToastAction | null>(null);
  const [icon, setIcon] = useState<"check" | "copy" | "send">("check");
  const [widthClassName, setWidthClassName] = useState("");
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };

  const showToast = useCallback((text: string, nextAction?: ToastAction, options?: ToastOptions) => {
    clearTimers();
    setMessage(text);
    setAction(nextAction ?? null);
    setIcon(options?.icon ?? "check");
    setWidthClassName(options?.widthClassName ?? "");
    setVisible(false);

    timers.current.push(
      window.setTimeout(() => setVisible(true), 20),
      window.setTimeout(() => setVisible(false), VISIBLE_MS),
      window.setTimeout(() => setMessage(null), VISIBLE_MS + EXIT_MS),
    );
  }, []);

  useEffect(() => clearTimers, []);
  const Icon = icon === "copy" ? Copy : icon === "send" ? Send : Check;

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
              className={`flex items-center gap-3 rounded-2xl bg-[#221D1ADD] px-4 py-3 text-[13px] font-semibold leading-5 whitespace-nowrap text-[#F7EFE9] shadow-[0_12px_32px_0_#14141A24,0_1px_2px_0_#0000000F] transition-all duration-200 ease-out ${widthClassName} ${
                visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
              }`}
            >
              <Icon size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span className="shrink-0">{message}</span>
              {action && (
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    setVisible(false);
                    setMessage(null);
                    action.onClick();
                  }}
                  className="pointer-events-auto shrink-0 cursor-pointer font-semibold text-show-accent"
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