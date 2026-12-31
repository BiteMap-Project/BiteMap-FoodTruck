# BiteMap mobile

The Expo customer app reads public schedules from Spring Boot's
`GET /api/vendor-stops`. Search matches trucks, cuisines, venues and addresses.
The two filters show the next seven days or stops scheduled at server time.
Pickup status is separate: an operator can pause ordering during a shift.
Location and sign-in aren't required for discovery. Tap a pin to show the
selected stop, or use the filter icon, sheet handle or Explore button to see
the accessible list, address, hours, refresh button and pagination. The map
shows the current results page, not a new server query on each pan.

The crosshair requests foreground location on demand, for a one-time position
and approximate straight-line distance. The app doesn't send these coordinates
to Spring Boot, store them on disk or track in the background. Saved trucks
are local bookmarks (public IDs and names only, scoped to the API origin),
not synchronized account favorites. Cards prefer an available menu item's
uploaded photo; [category artwork](assets/README.md) is illustrative.

View menu, Orders and Account open the existing website, where login and
checkout stay in the browser. No session is transferred to the app.

See the [mobile backend integration strategy](../docs/mobile-backend-integration.md)
for the existing APIs, authentication options and first integration milestone.

## Run on a Mac

Use Node 24 and npm. Install an iOS Simulator runtime through Xcode and/or
create a virtual phone in Android Studio. Your shell should resolve `adb` and
`emulator` from the Android SDK. Start the devices before launching.

Start the [local backend](../README.md) first. Confirm that
`curl -fsS http://127.0.0.1:8080/api/vendor-stops` returns JSON on the Mac.
An empty `items` list is valid: publish a stop through the operator website
in your development environment to see it here. From this directory:

```sh
npm ci
npm start -- --localhost
```

Press **i** for iOS and **a** for Android on the same server. For a single device
use `npm run ios` or `npm run android`. Use Expo Go compatible with SDK 58.
Press **r** to reload if Expo Go still shows an earlier project. Stop Metro
with Ctrl+C. Do not run create-expo-app again.

## API settings

In development the iOS Simulator defaults to `http://127.0.0.1:8080` and Android
Emulator to `http://10.0.2.2:8080`. If Android times out, use USB debugging's
port forwarding on the emulator. This also lets both platforms use one URL:

```sh
adb reverse tcp:8080 tcp:8080
adb reverse tcp:5173 tcp:5173
EXPO_PUBLIC_API_URL=http://127.0.0.1:8080 npm start -- --localhost
```

Use your actual backend port if different. If Expo itself cannot load on
Android, forward Metro's port too (normally `adb reverse tcp:8081 tcp:8081`).
Remove a forwarding rule when finished with e.g. `adb reverse --remove tcp:8080`.

For a physical phone or hosted environment set the following **public**
values in an ignored `.env.local` (see [.env.example](.env.example)) or in the
build environment. Restart Metro after changes. Use an HTTPS origin without
a path, credentials, query, or fragment. Do not expose the development database
or Compose ports to the internet.

| Setting | Values |
| --- | --- |
| `EXPO_PUBLIC_APP_ENV` | `development` (debug default), `staging`, `production` (release default) |
| `EXPO_PUBLIC_API_URL` | Actual HTTPS API origin for staging and production. Only debug development permits HTTP to the simulator hosts above or localhost. |
| `EXPO_PUBLIC_WEB_URL` | Website origin for menu, order and account links. Defaults to the simulator host on port 5173 only for local development. Use HTTPS for hosted builds. |

Start the Vite frontend on port 5173 to test browser links locally.
Expo Go uses its own maps configuration. Standalone Android builds need
the Maps SDK for Android enabled and `GOOGLE_MAPS_ANDROID_API_KEY` set
when generating the native app. Restrict this client key to the Android
package, signing certificate and Maps SDK, and rebuild after changes.
Never commit it. Without a configured key the standalone Android app
offers the stop list instead of mounting the map. iOS uses Apple Maps.
See [Expo map configuration](https://docs.expo.dev/versions/latest/sdk/map-view/).

Expo embeds public values in bundles. **Never put secrets here.** Missing or
invalid release settings disable requests. There is no fallback to sample data
or a simulator. The CI export checks bundling without a server; configure and
verify the real origin before distributing any build.

The [public GET client](src/api/client.ts) omits credentials, enforces a
10-second deadline and validates JSON with Zod. Use a feature service like
[discovery](src/features/discovery/stops.ts) for endpoint-specific schemas and
queries. Search is debounced; changing search or page aborts older requests.
Schedules refresh every 30 seconds while active and on resume. A failed
refresh does not leave stale pickup badges onscreen. No sample or cached
results are substituted on failure.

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

On each phone, search for a published truck and tap the venue to check its
address. Compare an active stop with a future stop of the same truck. Switch
to Scheduled now, clear search, then update the venue in the test environment
and refresh. Check no matches, failed connection and retry. These flows
should work without granting location access. Test denial, then foreground
permission, recentering, and distance on physical devices. Check Saved after
an app restart; verify links against the intended website. Before release
check map rendering, provider attribution and permissions on signed builds.

The scoped minimatch override is for @expo/fingerprint. Reconsider it when
upgrading Expo; check npm audit and run `npx fingerprint fingerprint:generate`
after changing it. Keep builds local until the team has inspected the cloud
build archive for database backups, credentials and unrelated files.
