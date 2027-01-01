import assert from 'node:assert/strict';
import test from 'node:test';

import { connectAndroid } from '../scripts/android-connect.mjs';

function deviceList(devices, mappings = '') {
  const writes = [];
  function adb(...args) {
    if (args[0] === 'devices') return 'List of devices attached\n' + devices;
    if (args.at(-1) === '--list') return mappings;
    writes.push(args);
  }
  return { adb, writes };
}

test('startup forwards only the local API and website on the online emulator', () => {
  const { adb, writes } = deviceList('emulator-5554\tdevice\r\nemulator-5556\toffline\r\nphone\tdevice\r\n',
    'host-15 tcp:8081 tcp:8081\n');
  connectAndroid({}, adb);
  assert.deepEqual(writes, [8080, 5173].map(port =>
    ['-s', 'emulator-5554', 'reverse', '--no-rebind', 'tcp:' + port, 'tcp:' + port]));
});

test('reconnecting is idempotent and never takes another project’s port', () => {
  const devices = 'emulator-5554 device';
  const ready = deviceList(devices, 'host-15 tcp:8080 tcp:8080\nhost-15 tcp:5173 tcp:5173');
  connectAndroid({}, ready.adb);
  assert.deepEqual(ready.writes, []);
  const conflict = deviceList(devices, 'host-15 tcp:8080 tcp:9001');
  assert.throws(() => connectAndroid({}, conflict.adb), /already forwards elsewhere/);
  assert.deepEqual(conflict.writes, []);
});

test('explicit API and web settings are respected; hosted builds never run adb', () => {
  const { adb, writes } = deviceList('emulator-5554 device');
  connectAndroid({ EXPO_PUBLIC_API_URL: 'http://localhost:18080', EXPO_PUBLIC_WEB_URL: 'https://web.example' }, adb);
  assert.deepEqual(writes, [['-s', 'emulator-5554', 'reverse', '--no-rebind', 'tcp:18080', 'tcp:18080']]);
  for (const environment of ['staging', 'production']) {
    connectAndroid({ EXPO_PUBLIC_APP_ENV: environment, EXPO_PUBLIC_API_URL: 'https://api.example' }, assert.fail);
  }
  connectAndroid({ EXPO_PUBLIC_API_URL: 'http://10.0.2.2:8080' }, assert.fail);
});

test('never pick a physical phone or guess between running emulators', () => {
  assert.throws(() => connectAndroid({}, deviceList('phone device').adb), /Start the Android emulator/);
  const { adb, writes } = deviceList('emulator-5554 device\nemulator-5556 device');
  assert.throws(() => connectAndroid({}, adb), /ANDROID_SERIAL/);
  assert.deepEqual(writes, []);
  connectAndroid({ ANDROID_SERIAL: 'emulator-5556' }, adb);
  assert.deepEqual(writes.map(args => args[1]), ['emulator-5556', 'emulator-5556']);
});
