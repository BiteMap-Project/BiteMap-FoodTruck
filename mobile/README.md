# BiteMap mobile

The customer app lives here, separate from the existing web frontend. This first
Expo Router screen is an **offline preview** with four fictional CSUN stops.
Times and serving labels are fixtures, not live GPS or ordering availability.
It does not call Spring Boot or store customer data.

See the [mobile backend integration strategy](../docs/mobile-backend-integration.md)
for the existing APIs, authentication options and first integration milestone.

## Run on a Mac

Use Node 24 and npm. Install an iOS Simulator runtime through Xcode and/or
create a virtual phone in Android Studio. Your shell should resolve `adb` and
`emulator` from the Android SDK. Start the devices before launching.

From this directory:

```sh
npm ci
npm start -- --localhost
```

Press **i** for iOS and **a** for Android on the same server. For a single device
use `npm run ios` or `npm run android`. Use Expo Go compatible with SDK 58.
Press **r** to reload if Expo Go still shows an earlier project. Stop Metro
with Ctrl+C. Do not run create-expo-app again.

## Verify

The [BiteMap CI workflow](../.github/workflows/ci.yml) runs these checks with
Node 24 from `mobile/` on pull requests into `main`, pushes to `main`, and
manual runs. To reproduce them from a clean checkout:

```sh
npm ci
npm run typecheck
npm run lint
npm test
CI=true npm run check:expo
npm run export:ci
```

The Expo check reports package versions incompatible with the SDK without
changing them. The export writes production JavaScript bundles and assets for
iOS and Android to the ignored `dist/` directory. It does not sign, publish,
or run native apps. Keep the following device checks separate.

On each phone, search for "soup", choose Serving now (no results),
then clear the filters. Expand Spicy Food to see where to pick up.
The preview should still work with location access denied.

The scoped minimatch override is for @expo/fingerprint. Reconsider it when
upgrading Expo; check npm audit and run `npx fingerprint fingerprint:generate`
after changing it. Keep builds local until the team has inspected the cloud
build archive for database backups, credentials and unrelated files.
