export const MAX_UNDO_STEPS = 20;

export interface UndoEntry {
  data: Uint8Array;
  focusBlockIndex: number | null;
}

/**
 * Adds a state to the undo history, dropping the oldest states beyond the limit.
 */
export function pushUndoEntry(stack: UndoEntry[], entry: UndoEntry, limit: number = MAX_UNDO_STEPS): UndoEntry[] {
  const next = [...stack, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function popUndoEntry(stack: UndoEntry[]): { stack: UndoEntry[]; entry: UndoEntry | null } {
  if (stack.length === 0) {
	return { stack, entry: null };
  }
  return { stack: stack.slice(0, -1), entry: stack[stack.length - 1] };
}
