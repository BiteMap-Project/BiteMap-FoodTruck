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

**View menu** and saved trucks open the native [truck page](src/features/menu/TruckMenu.tsx).
Orders and Account still open the existing website. No browser session or
cart is transferred. The native cart is an estimate, not a submitted order.

## Truck menu and cart

- The public profile (`GET /api/vendors/{id}`) supplies the menu, prices and
  ordering window. The server's optional item `status` distinguishes
  `SOLD_OUT` from `INACTIVE`. With an older backend, `available: false`
  displays as Unavailable. Uploaded photos use the vendor's
  `/menu-items/{itemId}/image` endpoint, with local illustrative fallbacks.
- Tapping the map pin or venue opens Pickup. A matching active
  `/pickup-stop` is required to add items. A scheduled stop selected on
  Explore is not proof of pickup availability. The app rechecks the menu
  every 30 seconds while active, on resume and on pull-to-refresh.
- Reviews reads the public `/reviews?page=…` endpoint on demand. Writing
  reviews, signing in and placing orders are not part of this page.

## Guest pickup cart (3A)

- Explore's bag and **View cart** open the [native cart](src/features/cart/CartScreen.tsx)
  at `/cart`. Browsing, adding items and reviewing the cart need no account.
  **Add items** goes back to the selected truck and stop. Switching pickups
  requires confirmation before replacing the cart.
- One device-local cart per API origin stores IDs, display names, quantities
  and the last acknowledged unit price in cents. That price is only used for
  comparison, never to calculate totals. Carts from older builds are still
  readable and require price confirmation. Editing quantities does not accept
  a changed price.
- The app rechecks the public menu and matching active pickup on entry, resume,
  pull-to-refresh and every 30 seconds while focused. Serving hours use the
  stop's time zone. The order cutoff can be earlier. Closed, changed or
  unverified stops block review. Sold-out, inactive and removed items stay
  removable, but are excluded from the estimate and block review.
- **Review checkout** opens a read-only review at `/cart-review` with a fresh
  server check. If a price or availability changes, return to the cart to
  resolve it. No order is submitted, no payment is collected and no items are
  transferred to a browser. Native sign-in (3B) and submission/recovery (3C)
  are separate milestones.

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

Both simulators use `http://127.0.0.1:8080` by default. Start the Android
emulator **before** running `npm run android` or `npm start -- --localhost`.
These scripts run [android-connect](scripts/android-connect.mjs) before Expo.
It uses `adb reverse` to connect the emulator's local API and website ports
(8080 and 5173 by default) to your computer. It skips physical devices and
hosted URLs and never replaces an existing conflicting forward. For multiple
emulators, set `ANDROID_SERIAL` to the intended ID from `adb devices`.

Emulator restarts clear forwarding. If Metro is already running, or you
started it directly with `npx expo start`, run this from `mobile/`, then
tap **Try again** or reload the app:

```sh
npm run android:connect
```

For another local API port set `EXPO_PUBLIC_API_URL` to the full loopback
origin in `.env.local` and restart Metro. Remove any old `10.0.2.2` override
to use forwarding. If Expo itself cannot load on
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
| `EXPO_PUBLIC_WEB_URL` | Website origin for order and account links. Defaults to the simulator host on port 5173 only for local development. Use HTTPS for hosted builds. |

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

For the menu, compare a truck with an uploaded item image against one
without. Tap the pin, switch between tabs, and check review pagination.
Add two dishes, restart the app, then reopen the cart from Explore. Change
an item price and mark another sold out on the test operator website.
Refresh and verify the estimate, removal of blocked items, undo and the
confirmation when switching pickup stops. Cancel a price change, edit a
quantity and confirm that price review is still required. Confirm the new
prices, reopen the cart and review checkout. Test a second price change
between cart and review. Check paused and closed pickup, offline retry,
removing the last item, large text, dark mode and screen-reader button
labels on both platforms.

The scoped minimatch override is for @expo/fingerprint. Reconsider it when
upgrading Expo; check npm audit and run `npx fingerprint fingerprint:generate`
after changing it. Keep builds local until the team has inspected the cloud
build archive for database backups, credentials and unrelated files.
