import { createContext, useContext } from 'react';

export const CallAndSocketContext = createContext(null);

export function useCallAndSocket() {
  const ctx = useContext(CallAndSocketContext);
  if (!ctx) {
    throw new Error('useCallAndSocket must be used inside a CallAndSocketProvider.');
  }
  return ctx;
}
