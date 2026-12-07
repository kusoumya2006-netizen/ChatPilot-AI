import React, { createContext, useContext } from 'react';
import { useActionsData } from '../hooks/useActionsData';

type ActionsContextValue = ReturnType<typeof useActionsData>;

const ActionsContext = createContext<ActionsContextValue | null>(null);

export const ActionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useActionsData();
  return <ActionsContext.Provider value={value}>{children}</ActionsContext.Provider>;
};

export function useActionsContext(): ActionsContextValue {
  const ctx = useContext(ActionsContext);
  if (!ctx) {
    throw new Error('useActionsContext must be used inside ActionsProvider');
  }
  return ctx;
}
