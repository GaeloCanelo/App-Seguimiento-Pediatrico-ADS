import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AdsToast, AdsToastVariant } from './AdsToast';

export interface ToastContextValue {
  showToast: (
    message: string,
    variant?: AdsToastVariant,
    durationMs?: number
  ) => void;
  hideToast: () => void;
}

interface ToastState {
  visible: boolean;
  message: string;
  variant: AdsToastVariant;
}

const DEFAULT_TOAST_DURATION_MS = 2800;

const NOOP_TOAST_CONTEXT: ToastContextValue = {
  showToast: () => {},
  hideToast: () => {},
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    variant: 'success',
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideToast = useCallback(() => {
    clearTimer();
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, [clearTimer]);

  const showToast = useCallback(
    (
      message: string,
      variant: AdsToastVariant = 'success',
      durationMs: number = DEFAULT_TOAST_DURATION_MS
    ) => {
      const trimmed = message.trim();
      if (!trimmed) {
        return;
      }
      clearTimer();
      setToast({
        visible: true,
        message: trimmed,
        variant,
      });
      if (durationMs > 0) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          setToast((prev) => ({ ...prev, visible: false }));
        }, durationMs);
      }
    },
    [clearTimer]
  );

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      hideToast,
    }),
    [showToast, hideToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <AdsToast
        visible={toast.visible}
        message={toast.message}
        variant={toast.variant}
        onDismiss={hideToast}
      />
    </ToastContext.Provider>
  );
}

export function useAdsToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx ?? NOOP_TOAST_CONTEXT;
}
