import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

import { apiOrigin, webOrigin } from '../src/api/config.ts';

// Use the same validated origins as the app. Never forward to a phone or replace
// another project's existing mapping.
export function connectAndroid(env, adb) {
  const settings = { development: true, environment: env.EXPO_PUBLIC_APP_ENV, url: env.EXPO_PUBLIC_API_URL };
  const origins = [apiOrigin(settings), webOrigin(settings, env.EXPO_PUBLIC_WEB_URL)];
  const ports = new Set();
  for (const origin of origins) {
    const match = /^http:\/\/(?:127\.0\.0\.1|localhost):(\d+)$/.exec(origin ?? '');
    if (match) ports.add('tcp:' + match[1]);
  }
  if (!ports.size) return;

  const devices = adb('devices').split(/\r?\n/).map(line => line.trim().split(/\s+/))
    .filter(([id, state]) => /^emulator-\d+$/.test(id) && state === 'device')
    .filter(([id]) => !env.ANDROID_SERIAL || id === env.ANDROID_SERIAL);
  if (!devices.length) throw new Error('Start the Android emulator first.');
  if (devices.length > 1) throw new Error('Set ANDROID_SERIAL to the emulator you want to use.');

  const [[serial]] = devices;
  const reverse = (...args) => adb('-s', serial, 'reverse', ...args);
  const mappings = reverse('--list').trim().split(/\r?\n/).map(line => line.split(/\s+/));
  for (const port of ports) {
    const existing = mappings.find(([, source]) => source === port);
    if (existing && existing[2] !== port) throw new Error(serial + ': ' + port + ' already forwards elsewhere.');
    if (!existing) reverse('--no-rebind', port, port);
  }
  return serial + ' connected to ' + [...ports].join(', ');
}

if (import.meta.main) {
  try {
    // Shell values take precedence over Expo's local development files.
    if (!process.env.EXPO_NO_DOTENV) {
      for (const path of ['.env.development.local', '.env.local', '.env.development', '.env']) {
        if (existsSync(path)) process.loadEnvFile(path);
      }
    }
    const result = connectAndroid(process.env, (...args) =>
      execFileSync('adb', args, { encoding: 'utf8', timeout: 8000 }));
    if (result) console.log('[BiteMap]', result);
  } catch (error) {
    const cause = error.code === 'ENOENT' ? 'Add Android SDK platform-tools to PATH.' : error.message;
    console.warn('[BiteMap] ' + cause + ' For Android, run npm run android:connect and reload.');
    // A missing Android SDK must not block an iOS developer starting Metro.
    if (process.env.npm_lifecycle_event !== 'prestart') process.exitCode = 1;
  }
}
