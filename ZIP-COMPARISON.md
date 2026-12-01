# BiteMap ZIP comparison and follow-up fixes

Compared: `BiteMap-FoodTruck(20261201-024954).zip` (your original) and `BiteMap-Simplified-Map.zip` (the previous simplified delivery). This updated package also includes the orange header and filter-width fixes requested afterward.

## What the comparison found

After normalizing Windows/Unix line endings, 480 shared files were unchanged and 18 existing files differed: 6 application files and 12 test files. The previous delivery added one stylesheet and its README. No source files were omitted.

The shorter ZIP excluded 4,512 installed dependency files (`node_modules`), 384 Git metadata files, 300 backend build-output files (`target`), 6 frontend build-output files (`dist`), and one local environment file. These are not removed app features. Keep your existing local environment configuration and Git repository. Dependencies and build output are regenerated using the project commands.

`DiscoverPage.tsx` shrank from 223 to 23 lines, mainly because the large decorative SVG, promotional sections, redundant headings/footer and page-switching markup were removed. Map, filter, results and request logic remain in separate components; the short page component calls them.

## A real behavior change to be aware of

The standalone all-trucks directory is no longer reachable through `/trucks`; that route redirects to the map. The map lists scheduled pickup stops matching the filters, by default the next 7 days. A truck with no matching scheduled stop is therefore absent from the main browsing list even though its individual profile still exists. The list counts stops, and a truck can have multiple stops.

This is more than a visual change. Removing the duplicate pages also removed the public route for browsing every truck regardless of schedule. `VendorResults.tsx` and its backend endpoint remain in the code, but the unified page does not render that component. Search on the unified page uses the existing stop search rather than the old directory search. No database records were deleted.

## Application files changed in the previous delivery

| File | Change and effect |
| --- | --- |
| `frontend/src/App.tsx` | `/trucks` and `/stops` redirect to `/`, preserving the query string. `/trucks/:id` profiles remain. |
| `frontend/src/pages/DiscoverPage.tsx` | Replaced the promotional layout and Map/All trucks/Schedule switcher with one heading, compact search and `StopResults` with the map enabled. Added a search-clear button. |
| `frontend/src/features/discover/CustomerLayout.tsx` | Sidebar became a top bar. Cart with quantity is always accessible. Explore navigation contains the map only. Route-change focus handling remains. This shared header also affects other customer pages. |
| `frontend/src/features/discover/ResponsiveNavigation.tsx` | Uses the existing dialog Menu on desktop as well as mobile. Removed the duplicate desktop navigation and automatic close when resizing to desktop. Escape, focus handling and account/route-change closing remain. |
| `frontend/src/features/discover/AccountNavigation.tsx` | Removed duplicate Cart entry and owner promotional block. Guest menu offers customer login and one truck-owner entry. Owner registration remains available from owner login. Signed-in customer, operator and administrator actions remain role-dependent. |
| `frontend/src/features/discover/StopResults.tsx` | Accepts the search control, wraps results in the responsive grid, puts filters behind a toggle and updates an empty-state hint. Existing fetching, date/cuisine/distance filters, geolocation, background refresh, error recovery, pagination and map/card behavior remain. |
| `frontend/src/features/discover/simple-discovery.css` (new) | Responsive map/list layout, compact cards, top bar and expandable filter styling. |

## Preserved code and capabilities

The comparison found no changes to backend source, database migrations, Docker configuration, CI workflow files, dependency manifests or lockfiles. Authentication rules, checkout/order/recovery services, reviews, operator scheduling/availability controls and admin functionality were not rewritten.

The existing map component, pins, card selection, directions, favorites, ratings, availability labels, menu/profile links, pickup addresses and times are retained. Upcoming-stop functionality is accessed through the date filters instead of a separate page. Customer orders, favorites, settings and owner/admin navigation are now inside Menu. Cart is in the top bar.

Source comparison establishes what changed; it does not prove every integration works. The verification limits below still apply.

## Follow-up changes in this package

- Top bar uses the existing site orange, `#b64923`, with white navigation and visible focus outlines.
- Replaced the native `details` filter wrapper with an explicit accessible toggle button (`aria-expanded`/`aria-controls`) and a hidden/shown form. The form now spans both grid columns: the search field and Filters button. Filter values are preserved when it closes.
- Updated the two component-test selectors affected by replacing `summary` with a button.
- Added width-alignment and open/close assertions to the existing responsive navigation browser test. This directly covers the reported layout bug.

## Test changes and verification

The previous delivery adapted 12 existing test files for the intentional navigation and scheduled-stop UI changes. Tests use stop fixtures on the unified discovery page, open Menu/Filters before accessing their contents, and use the new link labels. The old promotional-layout expectations were replaced with responsive unified-page and legacy-route expectations. No test cases were deleted or disabled; the component suite still contains 432 tests. Assertions still exercise requests, cancellation, debouncing, pagination, errors, account isolation, role-based actions, cart state, recovery and profile navigation.

The complete list of changed test files is in `SIMPLIFIED-MAP-README.md`.

Verified for this update:
- 432 frontend unit/component tests passed across 52 files. After correcting the two test-selector TypeScript options, both affected files were rerun: 20 tests passed.
- Production TypeScript/Vite build passed.
- Browser-test TypeScript check passed, including the new width assertions.
- Lint completed with zero errors and the four existing warnings in TruckMap, RepeatScheduleFields, OwnerDashboard and ScheduleForm.
- Headless-browser smoke checks with mock API data at 1440, 768, 390 and 375 pixels: orange header, full-width expanded filters, collapse behavior, no horizontal overflow, Menu/Escape focus return and no page JavaScript errors. Screenshots were inspected at desktop and phone widths.

Not run: the full Docker/PostgreSQL integration/browser suite or backend suite, because Docker is unavailable here. Live Geoapify tiles were not tested; the smoke checks used a dummy key and intentionally blocked tile requests. Keep your real local key. CI must pass before merging.
