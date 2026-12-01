# Simplified BiteMap discovery

## Changes
- One map + pickup-location list instead of separate Discover Trucks and Upcoming Stops pages.
- Desktop: map left, compact search and expandable Filters above the list on the right.
- Phone: search, map, then the truck list. No horizontal overflow at the checked widths.
- Burnt-orange top bar with Cart and Menu on every customer page.
- Menu has customer login and one truck-owner entry; the owner login page retains its account-creation link. Existing signed-in role-based actions remain.
- Old /trucks and /stops bookmarks redirect to / and preserve query filters. Individual /trucks/:id profiles still work.
- Compact cards retain availability, ratings, pickup address/hours, favorites, menu links and directions.
- No backend, database, dependency, or authentication-rule changes.

## Important browsing change
The separate all-trucks directory is no longer reachable from the public UI. The unified page lists scheduled stops matching the date/search filters (next 7 days by default), so trucks without matching stops are absent from this list. Their profiles, menus and stored data remain. See `ZIP-COMPARISON.md` for the complete comparison.

## How to use the ZIP
1. Extract to a separate folder first.
2. On your feature branch, copy the changed frontend files listed below into your existing repository at the same paths. Alternatively copy the included frontend source over the matching version of your project.
3. Keep your existing .git folder and local .env files. They are deliberately not included. Do not delete your database or overwrite teammates' newer changes without reviewing the diff.
4. Run the checks below, then restart your usual dev server or rebuild with docker compose up --build -d from the project root.

## Verification
- All 432 frontend unit/component tests passed across 52 files. No tests were deleted or disabled.
- Production TypeScript/Vite build passed.
- Browser-test TypeScript check passed.
- Lint passed with the same four existing warnings (TruckMap, RepeatScheduleFields, OwnerDashboard, ScheduleForm).
- Headless-browser smoke checks at 1440px, 768px, 390px and 375px: no horizontal overflow, search placed correctly, menu opens/closes with Escape, filters expand to the full combined search/button width and collapse, no JavaScript errors. Used mock truck data and a dummy map key for layout verification; live Geoapify tiles were not verified.
- Full Docker/PostgreSQL ordering browser suite and backend suite were NOT run in this workspace (Docker unavailable). Backend source is unchanged. CI must still pass before merging; local frontend success is not a guarantee of all CI jobs.

## Tests adjusted
Tests now use scheduled-stop response fixtures on the unified discovery page, open Menu before using account actions, and expand Filters before using the time/cuisine options. Assertions for debouncing, request cancellation, error/retry states, pagination, profile navigation, session privacy, role checks, cart counts and checkout recovery remain. The old promotional-layout browser test now asserts the compact responsive layout and legacy-URL redirect. Browser ordering tests keep their order/security assertions and use the top Cart/Menu controls.

## Commands (PowerShell, inside frontend)
```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run lint
npm.cmd run test:e2e:typecheck
```
With Docker Desktop running, use the existing disposable integration runner:
```powershell
npm.cmd run test:e2e
```

## Changed existing files
- `frontend/e2e/customer-navigation.spec.ts`
- `frontend/e2e/ordering.spec.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/StatusViews.test.tsx`
- `frontend/src/features/discover/AccountNavigation.test.tsx`
- `frontend/src/features/discover/AccountNavigation.tsx`
- `frontend/src/features/discover/CustomerLayout.test.tsx`
- `frontend/src/features/discover/CustomerLayout.tsx`
- `frontend/src/features/discover/DiscoveryNavigation.test.tsx`
- `frontend/src/features/discover/ResponsiveNavigation.tsx`
- `frontend/src/features/discover/StopResults.test.tsx`
- `frontend/src/features/discover/StopResults.tsx`
- `frontend/src/features/discover/TruckMap.test.tsx`
- `frontend/src/features/favorites/favorites.test.tsx`
- `frontend/src/features/operator/ownerReturn.test.tsx`
- `frontend/src/pages/DiscoverPage.test.tsx`
- `frontend/src/pages/DiscoverPage.tsx`
- `frontend/src/pages/TruckMenuPage.test.tsx`

## New file
- `frontend/src/features/discover/simple-discovery.css`
