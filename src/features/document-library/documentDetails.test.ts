import { formatFileSize, formatUpdatedAt } from './documentDetails';

describe('documentDetails', () => {
  it('should show bytes when the file is smaller than 1 KB', () => {
	expect(formatFileSize(512)).toBe('512 B');
  });

  it('should show rounded kilobytes when the file is smaller than 1 MB', () => {
	expect(formatFileSize(1536)).toBe('2 KB');
  });

  it('should show megabytes with one decimal and comma when the file has 1 MB or more', () => {
	expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1,5 MB');
  });

  it('should format the date as dd/mm/yyyy hh:mm when given a timestamp', () => {
	const timestamp = new Date(2026, 11, 4, 9, 5).getTime();

	expect(formatUpdatedAt(timestamp)).toBe('04/12/2026 09:05');
  });
});
