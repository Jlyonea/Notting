import type { UndoEntry } from './undoHistory';
import { MAX_UNDO_STEPS, popUndoEntry, pushUndoEntry } from './undoHistory';

function createEntry(marker: number): UndoEntry {
  return { data: new Uint8Array([marker]), focusBlockIndex: marker };
}

describe('undoHistory', () => {
  it('should add the entry to the end when pushing into the history', () => {
	const stack = pushUndoEntry([createEntry(1)], createEntry(2));

	expect(stack.map((entry) => entry.focusBlockIndex)).toEqual([1, 2]);
  });

  it('should drop the oldest entry when the history exceeds the limit', () => {
	let stack: UndoEntry[] = [];
	for (let marker = 1; marker <= MAX_UNDO_STEPS + 1; marker++) {
	  stack = pushUndoEntry(stack, createEntry(marker));
	}

	expect(stack).toHaveLength(MAX_UNDO_STEPS);
	expect(stack[0].focusBlockIndex).toBe(2);
  });

  it('should return the last entry and the remaining history when popping', () => {
	const { stack, entry } = popUndoEntry([createEntry(1), createEntry(2)]);

	expect(entry?.focusBlockIndex).toBe(2);
	expect(stack.map((item) => item.focusBlockIndex)).toEqual([1]);
  });

  it('should return no entry when the history is empty', () => {
	expect(popUndoEntry([])).toEqual({ stack: [], entry: null });
  });
});
