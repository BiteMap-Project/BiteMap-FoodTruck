# BiteMap Mobile — Backend Integration Strategy

**Status: public discovery and native truck menus integrated locally.** The [Expo app](../mobile/README.md) reads schedules, menus, pickup availability and reviews from Spring Boot. Its local cart does not submit orders. Protected flows and public deployment remain proposals, not deployed services.

Use the existing Spring Boot REST API and PostgreSQL database for both the React website and the React Native app. Keep checkout, pricing, availability and authorization in Spring Boot so both clients follow the same rules.

**Start here:** [Connect discovery on iOS and Android](#16-first-integration-milestone). The public endpoints do not require sign-in. The mobile identity provider, token policy, hosting and team assignments are still open for discussion.

**Contents**

- Architecture and identity: [Architecture](#1-architecture) · [Current capabilities and gaps](#2-current-capabilities-and-gaps) · [Integration options](#3-integration-options) · [Authentication options](#4-authentication-options)
- Mobile integration: [Existing API reference](#5-existing-api-reference) · [Discovery example](#6-discovery-example) · [Mobile project structure](#7-mobile-project-structure) · [Libraries and caching](#8-libraries-and-caching)
- Reliability and operations: [Checkout and duplicate order prevention](#9-checkout-and-duplicate-order-prevention) · [Live order updates](#10-live-order-updates) · [Development environments](#11-development-environments) · [Production requirements](#12-production-requirements)
- Delivery: [Deployment options](#13-deployment-options) · [Proposed team responsibilities](#14-proposed-team-responsibilities) · [Development roadmap](#15-development-roadmap) · [First integration milestone](#16-first-integration-milestone)

## 1. Architecture

Our existing application:

```text
Customer Website ──┐
                   ├──► Spring Boot ──► PostgreSQL
Operator Website ──┘
```

Our proposed production architecture:

```text
┌─────────────────────────────────────────────┐
│                 CLIENTS                     │
│                                             │
│   Customer Web       Operator Web           │
│   React              React                  │
│                                             │
│   iOS App            Android App            │
│   React Native       React Native           │
└──────────────────────┬──────────────────────┘
                       │
                  HTTPS / REST
                       │
┌──────────────────────▼──────────────────────┐
│              API ENTRY POINT                │
│       TLS • Rate limiting • Routing         │
└──────────────────────┬──────────────────────┘
                       │
┌──────────────────────▼──────────────────────┐
│            SPRING BOOT BACKEND              │
│                                             │
│   Authentication      Authorization         │
│   Truck Discovery     Menu Management       │
│   Order Management    Pickup Verification   │
│   Favorites           Customer Reviews      │
│   Scheduling          Order Recovery        │
└──────────┬──────────────┬─────────────┬─────┘
           │              │             │
     PostgreSQL      Image Storage   Notifications
                       (Future)        (Future)
```

**One backend, one source of truth, multiple applications.**

For example, imagine a customer ordering from Spicy Food:

1. The customer opens the iPhone application.
2. They discover Spicy Food near CSUN.
3. They place a pickup order.
4. Spring Boot validates and saves the order.
5. The truck owner receives it on the existing website.
6. The owner accepts the order and marks it ready.
7. The customer's phone displays the updated status.
8. The owner verifies the pickup code.

We should not need separate ordering systems for any of these platforms.

## 2. Current capabilities and gaps

This inventory distinguishes existing web and backend functionality from work still needed in the mobile app.

| Functionality | Existing implementation | Mobile work required |
| --- | --- | --- |
| Customer registration | ✅ Available | Connect registration |
| Customer login | ✅ Available | Adapt authentication |
| Password recovery | ✅ Available | Mobile recovery flow |
| Search food trucks | ✅ Available | Connected via public stop search |
| Nearby truck discovery | ✅ Available | Location permissions and UI |
| Truck schedules | ✅ Available | Connected, with stop-local hours |
| Truck availability | ✅ Available | Connected for each scheduled stop |
| Menu and pricing | ✅ Available | Connected; refreshes prices and availability |
| Menu images | ✅ Available | Connected; operator photos first |
| Favorites | ✅ Available | Local bookmarks only; account sync pending |
| Customer reviews | ✅ Available | Public pages connected; posting pending |
| Shopping cart | ✅ Web implementation | Local estimates and persistence; no web sync |
| Place orders | ✅ Available | Mobile checkout |
| Duplicate order prevention | ✅ Available | Mobile recovery implementation |
| Order tracking | ✅ Available | Mobile tracking integration |
| Order cancellation | ✅ Available | Connect API |
| Pickup verification | ✅ Available | Customer code display |
| Account settings | ✅ Available | Native settings |
| Mobile push notifications | ❌ Not implemented | New functionality |
| Mobile token authentication | ❌ Not implemented | Architecture decision |
| Mobile-specific CI | [Mobile job configured](../.github/workflows/ci.yml) | [Verify locally](../mobile/README.md#verify) and check the pull request run |
| Public production API hosting | ⚠️ Not established in inspected setup | Deployment configuration |

See the [mobile setup](../mobile/README.md#api-settings), [public GET client](../mobile/src/api/client.ts) and [validated stop contract](../mobile/src/features/discovery/stops.ts).

Our biggest challenge is not building more business APIs. It is integrating the existing ones correctly.

## 3. Integration options

There are four main approaches worth considering.

### Option A — Connect directly to existing REST APIs

**Recommended starting point.**

```text
React Website ──────┐
                    │
iPhone App ─────────┼──► Spring Boot REST API ──► PostgreSQL
                    │
Android App ────────┘
```

The mobile application communicates directly with our Spring Boot application using HTTP requests.

For example:

```http
GET /api/vendor-stops
GET /api/vendors/1
POST /api/customer/orders
```

The website and mobile application consume the same underlying services.

**Advantages**

- Maximum reuse of existing code.
- No duplicate business logic.
- Lower infrastructure costs.
- Easier for our five-person team to maintain.
- Consistent pricing and order statuses.
- Existing operator website continues working.

**Disadvantages**

- Authentication requires some additional work.
- We must maintain API compatibility with older mobile versions.
- Some screens may eventually need optimized responses.

**Verdict:** Start with the existing REST endpoints.

### Option B — Backend for Frontend (BFF)

A Backend for Frontend is an additional API layer designed specifically for a particular client.

```text
Website ────────────────────► Spring Boot
                                  ▲
                                  │
Mobile App ──► Mobile BFF ────────┘
                                  │
                              PostgreSQL
```

Imagine our mobile home screen needs:

- Nearby trucks.
- Customer favorites.
- Current active order.
- Recommended trucks.
- Customer information.

If a screen needs five requests, we could introduce a single endpoint like this one (illustrative only):

```http
GET /api/mobile/v1/home
```

The backend combines everything into one optimized response.

**Advantages**

- Fewer mobile network requests.
- Smaller, more targeted responses.
- Independent mobile experience.
- Useful for complex home screens.

**Disadvantages**

- Additional maintenance.
- More testing requirements.
- Potential duplication.
- More infrastructure if deployed separately.

**Recommendation:** Add selected aggregation endpoints inside Spring Boot only when measurements show a performance problem. A separate BFF service is unnecessary today.

### Option C — GraphQL

GraphQL allows the application to request specific fields instead of receiving a fixed REST response.

Example of a hypothetical query, not an existing BiteMap endpoint:

```graphql
query {
  nearbyTrucks {
    id
    name
    rating
    availability
    menu {
      name
      price
    }
  }
}
```

**Advantages**

- Flexible data requests.
- Useful for complicated screens.
- Can reduce unnecessary response data.

**Disadvantages**

- Additional development complexity.
- New authorization and query performance considerations.
- Additional monitoring and testing.
- Our existing REST APIs already solve most requirements.

**Verdict:** Not necessary for BiteMap at this stage.

### Option D — Separate mobile backend

```text
Website ──► Web Backend ──────┐
                               ├──► Database
Mobile ───► Mobile Backend ───┘
```

**Avoid for now.**

We could end up maintaining two implementations of:

- Checkout validation.
- Customer authentication.
- Order cancellation.
- Menu availability.
- Pickup verification.
- Pricing calculations.

If someone fixes a checkout bug in one backend and forgets the other, we create inconsistent behavior.

### Final comparison

| Architecture | Complexity | Cost | Existing code reuse | Recommendation |
| --- | --- | --- | --- | --- |
| Shared REST API | Low | Low | Very high | Start here |
| Mobile BFF | Medium | Medium | High | Introduce when needed |
| GraphQL | Medium–high | Medium | Partial | Not required |
| Separate backend | High | High | Low | Avoid |

## 4. Authentication options

The main decision is how mobile users will sign in without changing the security of the existing website.

### How BiteMap currently authenticates users

We currently use:

- Spring Security.
- Server-side HTTP sessions.
- `JSESSIONID` cookies.
- Cross-site request forgery (CSRF) protection.
- Role-based authorization.
- A 30-minute session inactivity timeout.
- Credential invalidation.
- Authentication rate limiting.

**Relevant files:**

- [SecurityConfiguration.java](../Backend/src/main/java/com/Bitemap/Backend/auth/SecurityConfiguration.java)
- [SessionController.java](../Backend/src/main/java/com/Bitemap/Backend/auth/SessionController.java)
- [AccountSessionFilter.java](../Backend/src/main/java/com/Bitemap/Backend/auth/AccountSessionFilter.java)

Our current browser login works like this:

```text
Customer enters email and password
                │
                ▼
       Request CSRF token
                │
                ▼
       Submit login request
                │
                ▼
     Spring verifies credentials
                │
                ▼
       Creates secure session
                │
                ▼
    Browser receives session cookie
                │
                ▼
   Subsequent requests use that cookie
```

This is a reasonable architecture for our website.

Native mobile applications behave differently from browsers. React Native documents known issues with cookie-based authentication. See [React Native networking documentation](https://reactnative.dev/docs/0.88/network).

There are three paths to evaluate. The last two share a token-based design; the difference is who operates the identity service.

### Option 1 — Continue using session cookies

We reuse our existing login endpoints without introducing token authentication.

The mobile app would need to:

1. Request a CSRF token.
2. Preserve the session cookie.
3. Submit login credentials.
4. Handle session rotation.
5. Obtain a fresh CSRF token.
6. Preserve authenticated requests.
7. Handle expiration and logout.

**Advantages**

- Minimal backend changes.
- Existing accounts continue working.
- Fastest initial integration.
- Existing security rules remain applicable.

**Disadvantages**

- Cookie management can be inconsistent across native platforms.
- Session restoration needs careful testing.
- CSRF lifecycle adds mobile complexity.
- Current inactivity timeout could create an inconvenient sign-in experience.
- Multiple backend instances require a deliberate session-sharing strategy.

**Verdict:** Prototype sign-in, session rotation, restoration, expiration and logout on both platforms before relying on cookies for a production mobile client.

### Option 2 — Mobile-specific token authentication

Under this proposal, the website keeps using sessions while mobile clients authenticate with bearer tokens.

```text
Website
   │
   └── Session Cookie + CSRF ──┐
                                │
                                ▼
                         Spring Security
                                │
                                ▼
Mobile                     Existing Users
   │                            │
   └── Bearer Access Token ─────┘
```

Both authentication methods identify the same BiteMap customer.

We could implement this using an established OAuth authorization server integrated with our existing account system.

The mobile application would receive two kinds of credentials.

| Credential | Purpose | Proposed lifetime |
| --- | --- | --- |
| Access token | Access protected APIs | 10–15 minutes |
| Refresh token | Obtain a new access token | Up to 30 days, subject to policy |

These are proposed starting policies, not existing BiteMap configuration.

#### Access token

When the customer requests their orders:

```http
GET /api/customer/orders
Authorization: Bearer <access-token>
```

In this proposed flow, Spring Security validates the access token and identifies the customer.

#### Refresh token

When the access token expires, the application can request a replacement without asking the customer to enter their password again.

Protect refresh tokens against replay. The proposed approach uses rotation, reuse detection and server-side revocation. See [OAuth security best practices](https://www.rfc-editor.org/rfc/rfc9700.html).

#### JWT or opaque access tokens?

| Property | JWT | Opaque token |
| --- | --- | --- |
| Format | Signed token containing claims | Random reference |
| Validation | Typically local signature validation | Server-side lookup or introspection |
| Immediate revocation | Requires additional controls | Easier with authoritative lookup |
| Infrastructure | Signing keys and validation | Token storage and lookup |
| Scaling | Efficient local validation | Requires scalable lookup |

Spring Security supports both approaches. [Spring Security OAuth resource server](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/index.html).

Prioritize reliable revocation and consistency with BiteMap accounts before optimizing authentication performance.

### Option 3 — Use an identity provider

We could use an established identity provider instead of operating our own authorization server.

Examples include:

- Microsoft Entra External ID.
- Auth0.
- Amazon Cognito.
- Keycloak, if we want to self-host.

The following diagram shows the sign-in and subsequent API request sequence:

```text
Mobile Application
        │
        ▼
Identity Provider
        │
        ▼
 Access Token
        │
        ▼
 Spring Boot API
        │
        ▼
 BiteMap Account
        │
        ▼
   PostgreSQL
```

Use the system browser and the OAuth 2.0 Authorization Code flow with Proof Key for Code Exchange (PKCE) for native sign-in.

This allows a user to authenticate without embedding a confidential client secret inside our mobile application. [OAuth for native applications](https://www.rfc-editor.org/rfc/rfc8252.html).

**Advantages**

- Established authentication implementations.
- Easier introduction of social sign-in and MFA.
- Less custom authentication infrastructure.
- Standardized authentication flows.

**Disadvantages**

- Potential recurring costs.
- Dependency on the provider.
- Existing customer accounts require a migration or linking strategy.
- Additional configuration and operational responsibilities.

We must not accidentally create separate accounts for existing BiteMap users or link accounts solely because email addresses match. External identities should be associated with a verified BiteMap account using the provider's stable identity identifiers. [OpenID Connect identity requirements](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability).

### Proposed authentication model

| Platform | Authentication |
| --- | --- |
| Existing customer website | Keep session cookies and CSRF |
| Existing operator website | Keep session cookies and CSRF |
| iOS application | OAuth authorization code + PKCE |
| Android application | OAuth authorization code + PKCE |
| Backend | Spring Security supporting both approaches |
| Database | Existing BiteMap accounts and roles |

Evaluate a managed identity provider against a Spring-based authorization server before choosing. Both approaches must preserve access to existing BiteMap accounts.

We should not build our own custom JWT authentication framework simply because it appears easier initially.

Do not disable CSRF globally. Keep CSRF checks on cookie-authenticated requests. If using dedicated Spring Security filter chains for mobile, ensure the bearer-only routes never fall back to browser cookies. See [Spring Security configuration](https://docs.spring.io/spring-security/reference/servlet/configuration/java.html) · [CSRF protection](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html).

**BiteMap integration constraint:** `AccountSessionFilter` expects an `AccountPrincipal`. Adding a JWT dependency alone will not make mobile authentication work. Map authenticated mobile identities to the existing account model and preserve checks for disabled accounts, role changes, ownership and credential changes.

## 5. Existing API reference

These routes exist in the Spring Boot baseline. They describe the server, not which features the phone currently uses. See the [API documentation](../README.md#api-documentation) and [unified account contract](unified-accounts.md).

### Public APIs — No login required

| Function | Method | Endpoint |
| --- | --- | --- |
| Discover scheduled trucks | `GET` | `/api/vendor-stops` |
| Search trucks | `GET` | `/api/vendors` |
| Truck profile and menu | `GET` | `/api/vendors/{id}` |
| Ordering availability | `GET` | `/api/vendors/{id}/availability` |
| Current pickup location | `GET` | `/api/vendors/{id}/pickup-stop` |
| Customer reviews | `GET` | `/api/vendors/{id}/reviews` |
| Rating summary | `GET` | `/api/vendors/{id}/review-summary` |
| Menu image | `GET` | `/api/vendors/{id}/menu-items/{itemId}/image` |

We can start integrating these immediately, without waiting for the authentication decision.

### Existing authentication APIs

| Function | Method | Endpoint |
| --- | --- | --- |
| Register | `POST` | `/api/auth/register` |
| Login | `POST` | `/api/auth/login` |
| Current account | `GET` | `/api/auth/me` |
| Logout | `POST` | `/api/auth/logout` |
| CSRF token | `GET` | `/api/auth/csrf` |
| Forgot password | `POST` | `/api/auth/forgot-password` |
| Reset password | `POST` | `/api/auth/reset-password` |

These currently follow our web authentication model. Mobile OAuth support would require additional implementation.

### Protected customer APIs

| Function | Method | Endpoint |
| --- | --- | --- |
| Add favorite | `PUT` | `/api/customer/favorites/{vendorId}` |
| Remove favorite | `DELETE` | `/api/customer/favorites/{vendorId}` |
| Get favorites | `GET` | `/api/customer/favorites` |
| Place order | `POST` | `/api/customer/orders` |
| Order history | `GET` | `/api/customer/orders` |
| Order details | `GET` | `/api/customer/orders/{id}` |
| Cancel order | `POST` | `/api/customer/orders/{id}/cancel` |
| Live order updates | `GET` | `/api/customer/orders/{id}/events` |
| Submit/update review | `POST` | `/api/customer/vendors/{vendorId}/review` |
| Update profile | `PATCH` | `/api/account/profile` |

The business functionality can be reused, but these protected APIs currently require the appropriate authenticated session and authorization.

## 6. Discovery example

The mobile list uses the same public schedule as the website, without the web proxy:

```text
Discovery Screen
       │
       ▼
 Discovery Service
       │
       ▼
 Shared API Client
       │
       ▼
 GET /api/vendor-stops
       │
       ▼
 Spring Boot
       │
       ▼
 PostgreSQL
       │
       ▼
 Actual scheduled trucks
```

Suppose a customer searches for Spicy Food.

Our mobile application sends a request like:

```http
GET /api/vendor-stops?q=Spicy%20Food&page=0&size=20
```

A simplified illustrative response would look like:

```json
{
  "items": [
    {
      "stopId": 42,
      "vendor": {
        "id": 1,
        "name": "Spicy Food",
        "category": "Indian",
        "averageRating": 4.5,
        "reviewCount": 12,
        "availability": {
          "status": "OPEN",
          "stopId": 42
        }
      },
      "venueName": "CSUN Library Lawn",
      "address": "18111 Nordhoff Street",
      "latitude": 34.24,
      "longitude": -118.53,
      "timeZone": "America/Los_Angeles",
      "status": "serving"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1
}
```

The app validates the full schedule fields it uses, including start, end and server timestamps omitted from this example. The native map and accessible stop list use the same results page. Selecting a stop by its ID keeps different visits by the same truck distinct.

### Scheduled hours versus ordering availability

Our backend already distinguishes between:

- A scheduled truck stop.
- A currently active truck stop.
- A truck accepting orders.
- A truck closing soon.
- A truck that has paused ordering.

Imagine the truck is physically serving food from 11 AM to 3 PM, but the owner stops accepting online orders at 2:45 PM.

At 2:50 PM, our application should communicate:

> **Pickup ordering closed**
>
> Scheduled until 3:00 PM.

It should not enable ordering simply because the scheduled closing time has not passed.

Our backend already calculates availability. The mobile app should use that information and match the active stop ID instead of recreating the rules using the phone's clock.

See [TruckAvailabilityService.java](../Backend/src/main/java/com/Bitemap/Backend/vendor/TruckAvailabilityService.java), the [stop search contract](vendor-stops-api.md) and the [ordering cutoff rules](closing-time-and-pickup-confirmation.md).

## 7. Mobile project structure

Proposed layout as features are added:

```text
BiteMap-FoodTruck/
│
├── Backend/
│   └── Spring Boot
│
├── frontend/
│   └── React Website
│
├── mobile/
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── (tabs)/
│   │   │   └── orders/
│   │   │
│   │   ├── api/
│   │   │   ├── client.ts
│   │   │   ├── errors.ts
│   │   │   └── config.ts
│   │   │
│   │   ├── features/
│   │   │   ├── discovery/
│   │   │   ├── authentication/
│   │   │   ├── menu/
│   │   │   ├── cart/
│   │   │   ├── checkout/
│   │   │   ├── orders/
│   │   │   ├── favorites/
│   │   │   └── reviews/
│   │   │
│   │   ├── components/
│   │   ├── storage/
│   │   ├── hooks/
│   │   └── theme/
│   │
│   └── tests/
│
├── packages/
│   └── api-contracts/       ← Proposed shared types
│
├── docs/
└── .github/workflows/
```

We should introduce these folders as we implement features, rather than creating dozens of empty directories upfront.

### Why introduce a centralized API client?

We don't want every developer independently writing networking logic inside their screens.

Instead:

```text
Discovery Screen ──► Discovery Service ──┐
                                         │
Menu Screen ───────► Menu Service ───────┤
                                         ▼
Cart Screen ───────► Order Service ──► API Client
                                         │
Profile Screen ────► Account Service ────┘
                                         │
                                         ▼
                                     Spring Boot
```

The API client will be responsible for:

- API base URL.
- Authentication headers.
- Request timeouts.
- Request cancellation.
- Error handling.
- Token refresh coordination.
- Safe retry policies.
- Network failure detection.
- Request identifiers for troubleshooting.

If we change our backend URL later, we change it in one place.

## 8. Libraries and caching

These are recommendations, not an installation checklist. See [mobile/package.json](../mobile/package.json) for the dependencies currently installed.

| Responsibility | Recommended technology |
| --- | --- |
| Mobile application | React Native + Expo |
| Programming language | TypeScript |
| Navigation | Expo Router |
| HTTP requests | Native Fetch API |
| Server data and caching | TanStack Query |
| Response validation | Zod |
| Local cart state | Zustand or a typed React reducer |
| Secure credential storage | Expo SecureStore |
| Non-sensitive preferences | AsyncStorage |
| Location | Expo Location |
| Authentication | Expo AuthSession / compatible provider SDK |
| Notifications | Expo Notifications |
| Error monitoring | Sentry or equivalent |
| API contracts | OpenAPI-generated TypeScript types |

### Why TanStack Query?

A customer opens Spicy Food, looks at the menu, returns to discovery and opens Spicy Food again.

We don't necessarily want to download the entire menu repeatedly.

A server-state library can help manage:

- Cached responses.
- Loading states.
- Background refreshes.
- Pagination.
- Duplicate requests.
- Network reconnection.
- Stale information.

However, we must configure the caching policy according to the data.

| Data | Proposed starting cache policy |
| --- | --- |
| Truck profiles | 5 minutes |
| Menu information | 1–2 minutes |
| Reviews | 5 minutes |
| Discovery results | 30 seconds |
| Ordering availability | Short-lived; revalidate before checkout |
| Pickup details | Fresh verification before checkout |
| Active order | Refresh approximately every 10 seconds |
| Completed order | Refresh on demand |
| Private account data | Account-scoped; clear on logout |

These are initial engineering choices to measure and refine.

We should never allow cached data to authorize an order.

## 9. Checkout and duplicate order prevention

A customer places an order for $25.

```text
Customer clicks Place Order
             │
             ▼
   Backend creates Order #105
             │
             ▼
     Internet disconnects
             │
             X
 Customer receives no confirmation
```

The customer reconnects and clicks Place Order again.

A poorly designed application might create Order #106.

Our existing backend already supports idempotency keys, which allow the same checkout attempt to be recognized.

See [OrderService.java](../Backend/src/main/java/com/Bitemap/Backend/order/OrderService.java) and the [checkout recovery contract](checkout-recovery.md).

### Example checkout request

```json
{
  "vendorId": 1,
  "pickupStopId": 42,
  "idempotencyKey": "51f743dc-1f23-43d4-a5cc-bbb712feaf52",
  "items": [
    {
      "menuItemId": 12,
      "quantity": 2
    },
    {
      "menuItemId": 15,
      "quantity": 1
    }
  ]
}
```

Notice what the mobile application does not decide:

- Final price.
- Customer ownership.
- Final order status.
- Whether the truck is accepting orders.
- Whether the menu item is available.
- Whether the pickup stop is valid.

Spring Boot calculates and verifies those things.

### Mobile-specific recovery

The website stores the unresolved checkout attempt in the browser’s `sessionStorage`.

React Native does not have that same browser lifecycle.

For mobile, we should securely persist the minimal checkout attempt before submitting it.

```text
Create checkout attempt
         │
         ▼
Save original request and key
         │
         ▼
Submit to Spring Boot
         │
    ┌────┴─────┐
    ▼          ▼
 Confirmed   Uncertain result
    │          │
    ▼          ▼
Clear cart   Preserve attempt
               │
               ▼
          Recover order
               │
               ▼
       Reuse original key
```

Even if the customer closes and reopens the application, we should be able to recover the original attempt, provided its protected local data is still available.

Preserve the `X-Checkout-Account-Id` consistency check. This header cannot grant access. Only the original signed-in account may see or recover the attempt, using its original cart, stop and key.

**Never automatically resubmit an uncertain checkout with a new key.** A failed retry does not prove that the original order failed. Keep the attempt locked until its outcome is known.

This is particularly important for mobile users moving between Wi-Fi and cellular networks.

## 10. Live order updates

We have three options.

| Approach | How it works | Recommendation |
| --- | --- | --- |
| Polling | Mobile periodically requests order details | First release |
| Server-Sent Events | Backend streams order change events | Later enhancement |
| Push notifications | Phone receives notifications while away | Production roadmap |

### Phase 1 — Polling

While the customer is viewing an active order:

```http
GET /api/customer/orders/105
```

We refresh approximately every 10 seconds.

We should:

- Pause polling when the application goes into the background.
- Refresh immediately when the customer returns.
- Increase the delay after repeated failures.
- Stop polling after cancellation or completion.
- Cancel outstanding requests after account switching.

This is relatively straightforward and reuses our existing REST endpoints.

### Phase 2 — Server-Sent Events

Our existing backend already supports:

```http
GET /api/customer/orders/{id}/events
```

Our current [OrderEventStreams.java](../Backend/src/main/java/com/Bitemap/Backend/order/OrderEventStreams.java) explicitly rechecks the HTTP session throughout the connection.

That means the existing stream will not automatically work with stateless mobile bearer authentication.

Adapt stream authorization and connection lifecycle before using it with mobile tokens. See [order notifications and session checks](order-notifications.md).

### Phase 3 — Push notifications

Eventually, we want customers to receive notifications like:

> **BiteMap**
>
> Your order from Spicy Food is ready for pickup.

The customer should not need to keep the application open.

The proposed architecture is:

```text
Operator marks order ready
            │
            ▼
Spring Boot saves order status
            │
            ▼
Notification worker
            │
            ▼
Push notification provider
        ┌───┴───┐
        ▼       ▼
       iOS    Android
```

Notifications should be generated only after the order update is committed. Opening one should retrieve the latest authorized order details.

We should not include the customer's pickup code in the notification.

## 11. Development environments

The [development Compose configuration](../docker-compose.yml) binds Spring Boot to the host’s loopback interface on port `8080` by default.

The website uses [Vite](../frontend/vite.config.ts) to forward `/api` requests to Spring Boot.

The native application cannot rely on that browser proxy. It needs its own configured API base URL.

| Environment | Proposed API base URL |
| --- | --- |
| iOS Simulator | `http://127.0.0.1:8080` |
| Android Emulator | `http://127.0.0.1:8080` via `adb reverse` |
| Physical iPhone | Shared HTTPS development API |
| Physical Android | Shared HTTPS development API |
| Staging | `https://api-staging.bitemap.example` |
| Production | `https://api.bitemap.example` |

The staging and production addresses are illustrative, not currently deployed domains.

Start the Android emulator before starting Expo with the [mobile npm scripts](../mobile/README.md#api-settings). They forward local ports through ADB because the emulator's direct host address (`10.0.2.2`) can time out in Expo Go. After restarting the emulator, run `npm run android:connect` from `mobile/` and reload. The iOS Simulator uses the Mac's localhost directly.

Local HTTP may require development-specific network configuration. We should not weaken network security in production builds.

### Environment configuration

Configure public values as described in [mobile API settings](../mobile/README.md#api-settings). For example:

```dotenv
EXPO_PUBLIC_APP_ENV=staging
EXPO_PUBLIC_API_URL=https://api-staging.bitemap.example
```

This is appropriate for a public API address.

It is not appropriate for:

- Database passwords.
- Private API keys.
- Token signing keys.
- SMTP credentials.
- OAuth client secrets.

Expo includes `EXPO_PUBLIC_` values in the compiled application. See [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

For mobile OAuth testing, we should also transition from Expo Go to our own Expo development builds. Expo documents that Expo Go cannot provide the custom app schemes required to properly test OAuth redirects. [Expo authentication guide](https://docs.expo.dev/guides/authentication/).

## 12. Production requirements

### A. API backward compatibility

A website can be updated centrally.

A mobile application is different. Some customers may continue using an older application for months.

For example, imagine we release BiteMap Mobile 1.0 and change the checkout request structure two months later.

Customers still running version 1.0 must not suddenly lose the ability to order.

We should establish these rules:

- Prefer adding fields over removing existing fields.
- Avoid changing field meanings.
- Preserve existing request contracts.
- Document API changes.
- Introduce versioned endpoints for breaking changes.
- Test supported older mobile contracts.
- Define an upgrade and retirement policy.

[Springdoc OpenAPI is configured in the development profile](../Backend/src/main/resources/application-dev.yaml). We can use it to generate shared TypeScript contracts.

This will reduce the possibility of frontend and mobile developers interpreting the same API differently.

### B. Mobile storage security

| Information | Storage approach |
| --- | --- |
| Access token | Application memory |
| Refresh token | Protected secure storage |
| Customer password | Never persist |
| Shopping cart | Account-scoped local storage with appropriate protection |
| Unresolved checkout | Protected durable storage |
| Pickup code | Retrieve when authorized; avoid persistence |
| Theme preference | Ordinary local storage |
| Public truck information | Temporary cache |

Expo SecureStore uses Android Keystore-backed encryption and iOS Keychain services. We should also explicitly handle credential removal and session revocation because iOS Keychain values may survive application reinstallation. [Expo SecureStore documentation](https://docs.expo.dev/versions/latest/sdk/securestore/).

### C. Standard error handling

Every mobile screen should follow the same response policy.

| Situation | Application behavior |
| --- | --- |
| 400 Invalid request | Display actionable validation feedback |
| 401 Authentication expired | Refresh credentials when appropriate or request sign-in |
| 403 Permission denied | Explain that the action is not allowed |
| 404 Resource unavailable | Show an appropriate unavailable state |
| 409 Conflict | Refresh relevant data and explain the conflict |
| 429 Too many requests | Respect the retry delay |
| 500/503 Server problem | Show temporary unavailability |
| No internet | Preserve work and communicate offline status |
| Checkout timeout | Preserve attempt and offer recovery |

For example, a 409 on checkout could mean the truck has stopped accepting orders.

Instead of showing:

> Error 409: Conflict

The customer should see:

> Spicy Food has stopped accepting orders. Your cart has been saved.

### D. Monitoring and observability

Before public release, we should be able to answer:

- How many customers are experiencing crashes?
- Which APIs are slow?
- How often does checkout fail?
- How many checkouts require recovery?
- Which application versions have problems?
- Are customers successfully receiving notifications?

We should introduce structured logs, request identifiers, performance metrics, crash monitoring and alerts.

Sensitive information such as passwords, session identifiers, access tokens and pickup codes must be excluded from logs. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## 13. Deployment options

Azure is a candidate, not a deployed environment. The following services illustrate one option.

| Component | Candidate service |
| --- | --- |
| Spring Boot API | Azure Container Apps |
| PostgreSQL | Azure Database for PostgreSQL |
| React website | Azure Static Web Apps or suitable web hosting |
| Menu images | Azure Blob Storage |
| Application secrets | Azure Key Vault |
| Application monitoring | Azure Monitor / Application Insights |
| Authentication | Entra External ID or another selected provider |
| Deployment automation | GitHub Actions |
| Mobile distribution | Apple App Store and Google Play |

```text
                Internet
                    │
                 HTTPS
                    │
           Azure-hosted API
                    │
             Spring Boot
                    │
         ┌──────────┼──────────┐
         ▼          ▼          ▼
     PostgreSQL    Blob     Monitoring
                  Storage
```

We do not need to purchase or configure every service immediately.

Our first milestone should be a working integration against an isolated local backend, followed by a shared HTTPS staging environment.

The existing development Compose configuration should not simply be exposed to the public internet.

## 14. Proposed team responsibilities

Suggested split for a team of five. Confirm owners before assigning work.

| Member | Primary responsibility |
| --- | --- |
| Deep — Technical lead | API architecture, Spring Security integration, API client, checkout reliability |
| Member 2 | Discovery, search, location permissions and native maps |
| Member 3 | Truck profiles, menu, categories and favorites |
| Member 4 | Cart, checkout interface and order tracking |
| Member 5 | Mobile CI, automated testing, staging and notifications |

Each member should work against shared API contracts.

A developer working on the menu should not need to wait for authentication to be completed, because the menu APIs are already public.

Likewise, the checkout developer can work with test fixtures while the authentication integration is being developed.

## 15. Development roadmap

Proposed sequence. P0 is the foundation, P1 covers core functionality and release checks, and P2 is an enhancement.

| Phase | Task | Priority |
| --- | --- | --- |
| 1 | Mobile CI and dependency checks | P0 |
| 2 | Environment configuration and centralized API client | P0 |
| 3 | Connect truck discovery to Spring Boot | P0 |
| 4 | Connect menus, pickup locations and availability | P0 |
| 5 | Shared API contracts and compatibility tests | P0 |
| 6 | Authentication architecture and device prototype | P0 |
| 7 | Secure login, signup and account restoration | P0 |
| 8 | Shopping cart and persistence | P1 |
| 9 | Checkout and duplicate-order recovery | P1 |
| 10 | Order history, tracking and cancellation | P1 |
| 11 | Favorites, reviews and account settings | P1 |
| 12 | Native maps and location integration | P1 |
| 13 | Push notifications | P2 |
| 14 | Monitoring, performance and security verification | P1 |
| 15 | Internal beta on physical devices | P1 |
| 16 | Production release | Final |

Security, accessibility and automated testing should be included throughout these phases.

## 16. First integration milestone

Start with mobile CI and read-only discovery against an isolated development backend. This does not require new database tables, an identity provider, cloud hosting or push notifications.

### Proposed Jira epic: Connect BiteMap Mobile to Existing Spring Boot APIs

#### Story 1 — Establish the mobile networking foundation

**Deliverables:**

- [x] Centralized API configuration.
- [x] Separate development, staging and production settings (hosting still needed).
- [x] iOS and Android local connectivity.
- [x] Typed public GET requests.
- [x] Request cancellation and timeouts.
- [x] Standard error handling.
- [x] Runtime response validation.
- [x] Automated tests.
- [x] Configure mobile CI checks.

#### Story 2 — Replace sample truck stops with real backend data

**Deliverables:**

- [x] Connect `GET /api/vendor-stops`.
- [x] Display actual truck names.
- [x] Display actual pickup locations.
- [x] Display real scheduled hours.
- [x] Display server-calculated ordering availability.
- [x] Implement search and pagination.
- [x] Add loading, offline, empty and error states.
- [x] Verify local connectivity and schedule updates on iOS Simulator and Android Emulator.
- [x] Run the existing website build, frontend tests and browser journeys against PostgreSQL.

### Acceptance test: one schedule, two phones

The simulator check used a disposable API and a direct test-data update. Run the
following operator-driven check against a shared test environment before release.

1. Create a Spicy Food stop on the operator website in the test environment.

2. Refresh discovery on the iPhone and Android devices. Confirm both show the same scheduled stop and hours.

3. Change the stop’s location on the operator website. Refresh both devices and confirm the new location appears without a mobile code change.

This verifies that the existing website, Spring Boot API, PostgreSQL database and mobile app work together.
