const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * 1024;

export function formatFileSize(bytes: number): string {
  if (bytes < BYTES_PER_KB) {
	return `${bytes} B`;
  }
  if (bytes < BYTES_PER_MB) {
	return `${Math.round(bytes / BYTES_PER_KB)} KB`;
  }
  return `${(bytes / BYTES_PER_MB).toFixed(1).replace('.', ',')} MB`;
}

/**
 * Formats a timestamp as "dd/mm/yyyy hh:mm" in the device local time.
 */
export function formatUpdatedAt(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
