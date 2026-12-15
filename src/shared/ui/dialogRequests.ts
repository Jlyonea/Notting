import type { ButtonVariant } from './AppButton';
import type { StatusTone } from './theme';

export interface DialogButton<T> {
  value: T;
  label: string;
  icon?: string;
  variant: ButtonVariant;
}

export interface DialogOptions<T> {
  /** Colors of the dialog header: green positive, yellow warning, red destructive, gray neutral. */
  tone: StatusTone;
  icon: string;
  title: string;
  message: string;
  /** Name of the document the question is about, shown in a highlighted chip. */
  subject?: string;
  /** Shown from top to bottom; the first one is the main action. */
  buttons: DialogButton<T>[];
  /** Result when the dialog is closed with the back button or replaced by another one. */
  cancelValue: T;
}

export interface DialogRequest {
  options: DialogOptions<unknown>;
  resolve: (value: unknown) => void;
}

type DialogListener = (request: DialogRequest | null) => void;

let listener: DialogListener | null = null;
let pending: DialogRequest | null = null;

/**
 * Called by the dialog host component. Returns the function that unregisters it.
 */
export function registerDialogHost(next: DialogListener): () => void {
  listener = next;
  next(pending);
  return () => {
	if (listener === next) {
	  listener = null;
	}
  };
}

/**
 * Shows a styled dialog and resolves with the value of the button the user tapped.
 */
export function showDialog<T>(options: DialogOptions<T>): Promise<T> {
  return new Promise<T>((resolve) => {
	if (!listener) {
	  console.warn('No dialog host is mounted, so the dialog was not shown.', options.title);
	  resolve(options.cancelValue);
	  return;
	}
	const previous = pending;
	let isSettled = false;
	const request: DialogRequest = {
	  options,
	  resolve: (value) => {
		if (isSettled) {
		  return;
		}
		isSettled = true;
		if (pending === request) {
		  pending = null;
		  listener?.(null);
		}
		resolve(value as T);
	  },
	};
	pending = request;
	previous?.resolve(previous.options.cancelValue);
	listener(request);
  });
}

/**
 * Shows a message with a single "Entendi" button.
 */
export function showNotice(options: Omit<DialogOptions<void>, 'buttons' | 'cancelValue'>): Promise<void> {
  return showDialog<void>({
	...options,
	buttons: [{ value: undefined, label: 'Entendi', variant: options.tone === 'danger' ? 'danger' : 'primary' }],
	cancelValue: undefined,
  });
}
