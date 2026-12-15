import { createContext, useContext } from 'react';

export interface ErrorDialogContextValue {
  /**
   * Shows the error dialog. The title says what failed; the message is derived from the error.
   * fallbackMessage replaces the generic text when the cause of the error is unknown.
   */
  showError: (title: string, error: unknown, fallbackMessage?: string) => void;
}

export const ErrorDialogContext = createContext<ErrorDialogContextValue>({
  showError: () => undefined,
});

export function useErrorDialog(): ErrorDialogContextValue {
  return useContext(ErrorDialogContext);
}
