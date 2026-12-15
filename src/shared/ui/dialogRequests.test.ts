import type { DialogOptions, DialogRequest } from './dialogRequests';
import { registerDialogHost, showDialog } from './dialogRequests';

const OPTIONS: DialogOptions<string> = {
  tone: 'danger',
  icon: '🗑️',
  title: 'Delete?',
  message: 'The document will be removed.',
  buttons: [
	{ value: 'delete', label: 'Delete', variant: 'danger' },
	{ value: 'cancel', label: 'Cancel', variant: 'neutral' },
  ],
  cancelValue: 'cancel',
};

describe('dialogRequests', () => {
  let shown: (DialogRequest | null)[];
  let unregister: () => void;

  beforeEach(() => {
	shown = [];
	unregister = registerDialogHost((request) => shown.push(request));
  });

  afterEach(() => {
	unregister();
  });

  it('should resolve with the value of the tapped button when the host answers', async () => {
	const answer = showDialog(OPTIONS);
	const request = shown[shown.length - 1];

	request?.resolve('delete');

	await expect(answer).resolves.toBe('delete');
	expect(shown[shown.length - 1]).toBeNull();
  });

  it('should resolve the previous dialog with its cancel value when a new one is shown', async () => {
	const first = showDialog(OPTIONS);
	const second = showDialog({ ...OPTIONS, title: 'Second' });

	await expect(first).resolves.toBe('cancel');
	expect(shown[shown.length - 1]?.options.title).toBe('Second');

	shown[shown.length - 1]?.resolve('delete');
	await expect(second).resolves.toBe('delete');
  });

  it('should resolve with the cancel value when no host is mounted', async () => {
	unregister();
	const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

	await expect(showDialog(OPTIONS)).resolves.toBe('cancel');

	warn.mockRestore();
  });
});
