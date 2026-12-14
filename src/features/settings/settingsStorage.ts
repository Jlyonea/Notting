import { File, Paths } from 'expo-file-system';

import type { AppSettings } from './appSettings';
import { DEFAULT_SETTINGS, parseSettings, serializeSettings } from './appSettings';

const SETTINGS_FILE_NAME = 'notting-settings.json';

export async function readSettings(): Promise<AppSettings> {
  const file = new File(Paths.document, SETTINGS_FILE_NAME);
  return file.exists ? parseSettings(await file.text()) : DEFAULT_SETTINGS;
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  const file = new File(Paths.document, SETTINGS_FILE_NAME);
  file.create({ overwrite: true });
  await file.write(serializeSettings(settings));
}
