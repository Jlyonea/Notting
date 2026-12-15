import { File, Paths } from 'expo-file-system';

import type { AppSettings } from './appSettings';
import { DEFAULT_SETTINGS, parseSettings, serializeSettings } from './appSettings';

const SETTINGS_FILE_NAME = 'notting-settings.json';

// Updates run one at a time, so two screens changing different settings never overwrite each other.
let updateQueue: Promise<unknown> = Promise.resolve();

export async function readSettings(): Promise<AppSettings> {
  const file = new File(Paths.document, SETTINGS_FILE_NAME);
  return file.exists ? parseSettings(await file.text()) : DEFAULT_SETTINGS;
}

/**
 * Changes some settings and keeps the others as they are saved.
 */
export function updateSettings(changes: Partial<AppSettings>): Promise<AppSettings> {
  const task = updateQueue.then(async () => {
    const settings = { ...(await readSettings()), ...changes };
    await writeSettings(settings);
    return settings;
  });
  updateQueue = task.catch(() => undefined);
  return task;
}

async function writeSettings(settings: AppSettings): Promise<void> {
  const file = new File(Paths.document, SETTINGS_FILE_NAME);
  file.create({ overwrite: true });
  await file.write(serializeSettings(settings));
}
