
import { createContext, useContext } from 'react';

export const AppContext = createContext(null);

export function useApp() {
  const context = useContext(AppContext);

  if (context === null) {
    throw new Error(
      'useApp must be used inside an AppProvider. ' +
      'Please wrap your application with AppProvider.'
    );
  }

  return context;
}
