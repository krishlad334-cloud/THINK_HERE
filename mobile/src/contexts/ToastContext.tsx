import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { registerWakeupListener } from '@/services/apiClient';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: number;
  title: string;
  message: string;
  type: ToastType;
}

export interface PrivacyAlertItem {
  message: string;
  violations: string[];
}

interface ToastContextValue {
  toast: ToastItem | null;
  wakeupMessage: string | null;
  privacyAlert: PrivacyAlertItem | null;
  showToast: (title: string, message: string, type?: ToastType) => void;
  closeToast: () => void;
  setPrivacyAlert: (alert: PrivacyAlertItem | null) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: null,
  wakeupMessage: null,
  privacyAlert: null,
  showToast: () => {},
  closeToast: () => {},
  setPrivacyAlert: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [wakeupMessage, setWakeupMessage] = useState<string | null>(null);
  const [privacyAlert, setPrivacyAlert] = useState<PrivacyAlertItem | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const closeToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (title: string, message: string, type: ToastType = 'info') => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToast({
        id: Date.now(),
        title,
        message,
        type,
      });
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 4000);
    },
    []
  );

  useEffect(() => {
    registerWakeupListener((msg) => setWakeupMessage(msg));
    return () => {
      registerWakeupListener(null);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider
      value={{
        toast,
        wakeupMessage,
        privacyAlert,
        showToast,
        closeToast,
        setPrivacyAlert,
      }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
