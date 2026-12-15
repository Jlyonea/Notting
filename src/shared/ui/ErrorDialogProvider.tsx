import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';

import { describeError } from '../errors/friendlyError';
import type { ShownError } from './ErrorDialog';
import { ErrorDialog } from './ErrorDialog';
import type { ErrorDialogContextValue } from './errorDialogContext';
import { ErrorDialogContext } from './errorDialogContext';

interface ErrorDialogProviderProps {
  children: ReactNode;
}

/**
 * Lets any screen show the error dialog. The dialog is rendered after the children, so it opens above other modals.
 */
export function ErrorDialogProvider({ children }: ErrorDialogProviderProps) {
  const [error, setError] = useState<ShownError | null>(null);

  const value = useMemo<ErrorDialogContextValue>(
	() => ({
	  showError: (title, cause, fallbackMessage) => {
		console.warn(`${title}:`, cause);
		setError({ title, ...describeError(cause, fallbackMessage) });
	  },
	}),
	[],
  );

  return (
	<ErrorDialogContext.Provider value={value}>
	  {children}
	  <ErrorDialog error={error} onClose={() => setError(null)} />
	</ErrorDialogContext.Provider>
  );
}
