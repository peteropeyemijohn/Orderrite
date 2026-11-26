# Orderrite Plan A: Phases

We work on one phase at a time. Each phase starts with a short plan that the owner approves, and ends with: the app running, tests passing, a secret scan, and a commit.

Status key: ⬜ not started · 🟨 in progress · ✅ done

| # | Phase | Status |
|---|---|---|
| 1 | Project setup and database (local only) | ✅ |
| 2 | Phone login | ✅ |
| 2b | Deploy a test environment | ✅ |
| 3 | Design system | ✅ |
| 4 | Admin panel, vendor dashboard and seed data | ⬜ |
| 5 | Customer browsing and cart | ⬜ |
| 6 | Checkout, Paystack test payments and order statuses | ⬜ |
| 7 | Rider flow and live tracking | ⬜ |
| 8 | Testing, polish, demo and portfolio polish | ⬜ |

---

## Phase 1: Project setup and database (local only)
- `.gitignore` first (no `.env` files, no `node_modules`)
- pnpm monorepo: `apps/api` (NestJS), `apps/web` (Next.js + Tailwind), `apps/mobile` (Expo + Expo Router), `packages/shared`. TypeScript strict everywhere.
- Prisma schema for all categories and cities: Country, City, CityFeeSettings, User (with role), Rider, Vendor, MenuItem, Address, Order (vendor optional for package delivery), OrderItem, Payment. Money as integer minor units plus a currency code.
- Seed script: Nigeria, Akure (active, with fee settings), and the first admin from `ADMIN_PHONE`
- `.env.example` files with fake values
- API health check, hello page in web and mobile
- Secret scan script (`pnpm check-secrets`)
- Nothing is deployed in this phase.

## Phase 2: Phone login
- Phone number + OTP login for every role. Any country dialling code, +234 by default.
- Fixed test OTP printed in the server log, behind an `SmsProvider` interface
- JWT access and refresh tokens
- Roles: CUSTOMER by default. Nobody can choose ADMIN or VENDOR. Admin comes from the seed, vendors are created by the admin.
- Login rate limiting (per phone number and per IP address)
- Login screens in mobile and web

## Phase 2b: Deploy a test environment
Goal: the app works without the owner's laptop, for a remote testing partner and for employers.

**Recommended setup**
- **API on Render (free web service).** Render builds from GitHub on every push to `main`. Region: Frankfurt (the closest Render region to the London database). It sleeps after about 15 minutes idle, so the first request can take about a minute. Database migrations run during each deploy.
- **Web on Vercel (free Hobby plan).** It also builds from GitHub. The vendor dashboard and admin panel get a public `*.vercel.app` address.
- **Database: Neon.** One separate Neon branch (a copy of the database) for the demo, so local experiments never break the live demo.
- ⚠️ **The public demo must use its own separate database** (for example a separate Neon branch with its own connection strings). Demo visitors must never touch the owner's private test data, and the private database must never have `DEMO_MODE` data seeded into it. Render's `DATABASE_URL` / `DIRECT_URL` must point at the demo branch only.
- **Mobile: Android APK via EAS Build** (Expo's cloud build service, free plan). The API address for the build is set in `apps/mobile/eas.json`, so the laptop's `apps/mobile/.env` keeps working for local development. We make a "preview" build that points at the Render API. EAS gives a download link and QR code, and testers install the APK directly (they allow "install unknown apps" once). There is no Play Store account and no laptop involved. iOS testers are not possible without a paid Apple account, so iOS is out of scope for Plan A.
- Small changes to screens can later be pushed to installed apps with EAS Update, without a new APK.
- The public Render address is used as the Paystack webhook URL, so no ngrok is needed.

**Deploy guide (step by step)**

*Files:* `render.yaml` (Render Blueprint), `scripts/render-build.sh`, `apps/web/vercel.json`, `apps/mobile/eas.json`, `scripts/demo-db.mjs`, `scripts/check-ip-limit.mjs`.

1. **History scan before the first push:** `pnpm check-secrets --history` must pass. Then `git push -u origin main`.
2. **Demo database branch.** Neon → Branches → New branch `demo` (parent `main`). It starts as a copy of main, so wipe it: put the demo branch's pooled and direct strings in `apps/api/.env.demo` (git-ignored) as `DATABASE_URL` and `DIRECT_URL`, then run `pnpm demo:db:reset` (type `demo` to confirm). The script refuses to run against the private database, forces `DEMO_MODE=true`, and never seeds a real `ADMIN_PHONE`.
3. **Render** → New → Blueprint → the repo. Paste the `sync: false` values. Use **fresh** secrets (`openssl rand -base64 48 | pbcopy`, a new run per secret), and use the same `WEB_PROXY_SECRET` value on Vercel. Set `CORS_ORIGINS=https://example.invalid` until the Vercel address exists. Every deploy runs `prisma migrate deploy` and the seed (both safe to repeat).
   - Check: `https://<api>.onrender.com/health` → `{"status":"ok","database":"ok"}`. Logs show `Sign-in codes: demo`.
4. **Vercel** → Add New → Project → the repo, **Root Directory `apps/web`**. Environment Variables: `API_URL` = the Render address, and `WEB_PROXY_SECRET`. Then set Render's `CORS_ORIGINS` to the exact Vercel address.
   - Check: the login page shows the DEMO banner. Admin demo account + `123456` → "Welcome, Admin".
5. **IP check** (Render has `IP_DEBUG=true` for now): run `pnpm check-ip https://<api>.onrender.com`. *Measured on the first deploy (2026-10-20): X-Forwarded-For arrives as `visitor, Cloudflare 172.x, Render 10.x`, so `TRUST_PROXY_HOPS=3`. A faked X-Forwarded-For entry stays at the start (ignored), a faked True-Client-IP is overwritten by the edge, and a faked CF-Connecting-IP is blocked. Re-run this check if Render's setup ever changes.* *Web logins: confirmed with the `IP check` log line (`source: web server; web server forward: accepted`). That needs the same `WEB_PROXY_SECRET` on Render and Vercel. Vercel hides saved "Sensitive" values (the edit box looks empty), so to change it, paste one fresh value into both places, then redeploy both.* Steps 1–2 must pass. If step 1 shows a Render internal IP, raise `TRUST_PROXY_HOPS` by one and re-check (or use `CLIENT_IP_HEADER` if the output shows a header that the edge sets and that ignores the fake value). Then `pnpm check-ip … --burst` and confirm a phone on mobile data can still request a code. **Afterwards set `IP_DEBUG=false` in `render.yaml` (done 2026-10-20).**
6. **Android build:** put the Render address in `apps/mobile/eas.json` (`EXPO_PUBLIC_API_URL`, not a secret). In `apps/mobile`: `pnpm dlx eas-cli@24.14.0 login`, `pnpm dlx eas-cli@24.14.0 init`, then `pnpm dlx eas-cli@24.14.0 build -p android --profile preview` (let EAS create and keep the signing key). Share the link it prints.
7. **README:** fill in the live links. Secret scan, commit, push.

**Result (completed 2026-10-22)**
- API: https://orderrite-api.onrender.com/health (Render, Frankfurt, free)
- Web: https://orderrite-apps.vercel.app (Vercel, fra1)
- Android APK (versionCode 2, safe-area fix, EAS Update): https://expo.dev/accounts/kalprice5/projects/orderrite/builds/cd624097-c278-459c-ac96-6e825a4e1b43
- Database: Neon `demo` branch (schema-only branch, reset and seeded with demo data only; no real phone numbers)
- Verified: per-visitor rate limits (direct and via the web server), demo logins on web and Android, iPhone + Android layout in Expo Go, an install over the previous APK as an update, and a test EAS Update published to the `preview` channel.

**Mobile updates without a new build (EAS Update, set up 2026-10-21)**
- Test first in Expo Go against the live demo API: `pnpm --filter mobile start:demo` (iPhone and Android, same Wi-Fi as the Mac).
- Ship a screen or text change to installed APKs: from the repo root, `pnpm --filter mobile update:demo` (channel `preview`). People get it the next time they fully close and reopen the app, sometimes on the second reopen.
- Updates only reach builds with the same native "fingerprint" (`runtimeVersion.policy: fingerprint`). After adding or upgrading a native package (anything installed with `expo install` that has native code), a **new EAS build** is needed. If `update:demo` says no compatible build exists, that's the reason.
- `update:demo` sets the live API address itself, so the laptop's `apps/mobile/.env` never leaks into an update.
- Each preview build gets a higher version code automatically (`autoIncrement`).

**Which Neon string goes where**

| Neon string | Laptop `apps/api/.env` | `apps/api/.env.demo` | Render |
|---|---|---|---|
| main, pooled | `DATABASE_URL` | ✗ | ✗ |
| main, direct | `DIRECT_URL` | ✗ | ✗ |
| demo, pooled | ✗ | `DATABASE_URL` | `DATABASE_URL` |
| demo, direct | ✗ | `DIRECT_URL` | `DIRECT_URL` |

**Demo admin:** Render has **no** `ADMIN_PHONE`, so the public demo has no real phone numbers at all. The seed skips the real-admin step when `DEMO_MODE=true` and `ADMIN_PHONE` is empty. The demo admin (+234 000 000 0004) is the admin on the demo. The owner's real admin exists only on the private branch.

**DEMO_MODE (demo deployment only)**
- `DEMO_MODE=true` only in the Render demo service. It defaults to false.
- Creates demo accounts (customer, rider, vendor, admin) with a published fixed login code, plus seeded test vendors and menus.
- Demo accounts can be reset with `pnpm demo:db:reset` (wipes the demo branch) or refreshed with `pnpm demo:db:seed`.
- Rate limiting stays on, even in demo mode.
- The API refuses to start with `DEMO_MODE=true` together with live Paystack keys.
- **Never enable DEMO_MODE in a real launch.**

**Before deploying: restrict keys and set spending limits**
- **Google Maps:** in Google Cloud Console → APIs & Services → Credentials, create separate keys:
  - Android key: restrict to "Android apps" with the app's package name and SHA-1 fingerprint (EAS shows it), and only the Maps SDK for Android.
  - Web/browser key: restrict to "Websites" with the Vercel domain (and `localhost` for development), and only the Maps JavaScript API.
  - Server key (API distance and geocoding): restrict by API (Distance Matrix / Routes, Geocoding). Render free has no fixed IP, so it relies on the API restriction and quotas. This key lives only in Render's environment variables and never in the app.
  - Set daily **quotas** per API (APIs & Services → each API → Quotas) and a **budget with alerts** (Billing → Budgets & alerts). Note that a budget only sends alerts. It does not stop spending by itself, so quotas are the real cap.
- **Paystack:** test keys only. The secret key lives only on Render. The public key is safe in the apps.
- **Cloudinary:** use signed uploads made through the API (the secret stays on Render). Free plan limits act as the cap.
- **Firebase:** not needed in Plan A (push notifications are in LATER.md).
- **Neon / Render / Vercel:** free plans with no card, or a card with spending limits switched on.
- Anything with `NEXT_PUBLIC_` or `EXPO_PUBLIC_` in its name is visible to everyone, so only restricted public keys may go there.

## Phase 3: Design system
- Show 3 colour options first (not Glovo's yellow or green). The owner picks one.
- One theme file for each app: colours, fonts, spacing, radius (about 16px), shadows, buttons, cards, inputs
- Shared money formatting helper and translations file in use
- Loading, empty and error state components

**Built (2026-10-23)**
- Tokens: `packages/shared/src/design/tokens.ts` (3 brand options, neutrals, spacing, radius, type scale, min tap 44, image ratios). `ACTIVE_BRAND` there sets the brand for mobile AND web.
- Contrast: `pnpm --filter shared contrast` prints the WCAG AA table; a test fails if any pair drops below AA.
- Mobile theme: `apps/mobile/src/theme/theme.ts` (fonts, text styles, `boxShadow` shadows for iOS + Android, motion with Reduce Motion support, component sizes). Font: Plus Jakarta Sans (5 weights, loaded by `expo-font`, no native change).
- Components: Button, Card, CategoryTile (icon / photo), CategoryGrid, VendorCard, PromoBadge, SearchBar, TabBar, Skeleton, EmptyState / ErrorState, AppImage, Notice.
- Data-driven home: `GET /config/public` gained `city` (name, currency, every category with `enabled` from `City.enabledCategories`). Additive only; no database change. Off categories show a "Soon" label and a "coming soon to <city>" notice.
- Dev-only design preview (`/dev-preview`, guarded by `__DEV__`): brand switcher, icon vs photo tiles, every component and state, sample home with made-up vendors (Unsplash photos).
- Release order: API change must be live on Render before the app update (`update:demo`). The fingerprint is unchanged (`1b9df0e7…`), so Phase 3 ships as an EAS Update, no build.

**Part 2 (2026-10-24)**
- Violet locked in (`ACTIVE_BRAND`), switcher removed. Each category has its own tint + icon colour (`categoryColors`, contrast-checked); violet only for actions/active states, red only for promos/alerts.
- Tab bar: equal tabs, a rounded pill that slides with a spring (jumps with Reduce Motion).
- Login: violet gradient hero (RN `experimental_backgroundImage`, no native package) with the wordmark and a bundled Unsplash jollof photo, white sheet, country picker with ALL dialling codes (`packages/shared/src/geo`, generated by `scripts/generate-country-list.mjs`), active countries first, default from data. "Try a demo account" lower down.
- Wordmark options A–D: `scripts/generate-wordmarks.mjs` draws letters as outlines from the font file (opentype.js, dev-only) into single SVGs in `apps/mobile/assets/brand/`, shown with `expo-image` (SVG support already in the build).
- `formatMoney(amount, { code, symbol })`: symbol from country data (new `Country.currencySymbol`, migration `20261024014831_country_currency_symbol`), no ".00" for whole amounts, own thousand grouping (same on Android and iPhone).
- `/config/public` adds `countries` and `currencySymbol` fields (additive).

**Part 2 fixes (2026-10-26)**
- Tab bar bug: `PressableScale` put layout styles on an inner view, so `flex: 1` never reached the touch area and tabs shrank to their text; the pill position was calculated, not measured. Fixed: one animated Pressable; the pill is placed from each tab's measured layout. Verified in a browser (react-native-web + Playwright screenshots): 4 equal tabs, pill centred on the active tab.
- Wordmark A chosen: bold tick (stem-thick), `accentOnViolet` tick on violet (4.04:1 on the lightest hero colour). Icon candidates: "o" with tick, tick inside the "o" (ring with a real gap), tick on a white tile; full-bleed, mark inside the Android safe zone (66/108); preview shows circle and rounded-square crops.
- Tagline option "Order right. Delivered fast." shown in the preview. Food icon brighter (#D2600E, 3.33:1). Heading "Your phone number". One label for the whole phone row. Thicker custom spinner. Web preview: token storage is skipped on web (no secure storage there).

**Part 2 decisions and small fixes (2026-10-28)**
- Chosen: wordmark A, app icon 2 (tick inside the "o", now with a thicker ring and a heavier, off-centre tick whose arm sweeps out through the gap), tagline "Order right. Delivered fast.". Other candidates and the old tagline removed. The icon goes live with the next planned build (see LATER).
- Food tile: subtitle "Restaurants near you" (per-category subtitles in i18n) and an arrow.
- Account card: name, number formatted by `formatPhone()` (shared, dialling code from the country list, e.g. `+234 000 000 0001`), "Demo account" chip for demo users; role hidden.
- Tab bar: a visible 1 px `divider` line and a slightly stronger upward shadow (pill unchanged).
- Log out asks first (`ConfirmDialog`, an in-app Modal: Cancel, tap outside and Android back all close it). Used on the customer, rider and staff screens via `LogOutButton`.

**Design touches: orbit hero and Glass (2026-11-07)**
- Login hero: six cut-out photos, one per category (rice plate, iced pink drink, headphones, perfume bottle, white supplement bottle, kraft box; Pexels; transparent WebP, 256 px tiles with a soft shadow baked in, light from above-left; about 73 KB in total, in `assets/images/hero/`) slowly circle the wordmark on an oval, each bobbing gently (`HeroOrbit`, Reanimated, one shared clock, transforms only). The list is `src/components/heroOrbitItems.ts`: add or remove photos and the orbit spaces them evenly. Speed, ring size and bob are `theme.orbit`. The tagline sits below the ring so no photo passes over text. Pauses when the screen is not in front or the app is in the background; holds still with Reduce Motion. Replaces the round jollof photo.
- Image choice after testing on Android: premium feel first, a balanced mix of categories second. Light colours, simple shapes, mostly shot from above, the same light direction and shadow on all six, no logos or readable text, items never rotate. Dark red/brown items with organic edges (zobo, tomatoes and pepper, suya) blended into the violet and were dropped. Cut-outs: the plate is an exact ellipse on its rim; the perfume cap was traced by hand (the background-removal model missed it); moulded marks on the supplement bottle's base were softened.
- `Glass` component: smoky see-through tint, thin light border, soft top highlight, soft shadow, no blur package. Solid fallback when iPhone's Reduce Transparency is on (Android has no such setting). White text passes AA even over a pure white photo (4.94:1, in the contrast test). Used on vendor photos for the rating, delivery time and "Closed" pills; shown in the dev preview with the solid fallback.
- Native fingerprint unchanged (no new packages): can ship as an EAS Update.

## Maintenance: Expo SDK 58 upgrade (2026-11-19, branch `sdk-58-upgrade`)
Outside the phase list. Reason: Expo Go on iPhone only opens SDK 58 projects. No new features.
- Expo 58, React Native 0.88, React 19.3, Reanimated 4.7, Expo Router 58 (`expo install --fix`, expo-doctor clean). Code fixes: the custom tab bar uses Expo Router 58's `emitter`/`navigateToTab`; orbit images are typed as bundled images.
- New app icon, Android adaptive/themed icon and favicon from `assets/brand/icon.svg`; violet splash (#5B3DF5) with the white mark.
- `expo-navigation-bar` plugin: `enforceContrast: false` (grey band gone), `style: 'dark'`. In phone Dark mode the buttons still started white, so `src/theme/navigationBar.ts` sets dark buttons at runtime (JS only, ships as an EAS Update). The app is light-only (`userInterfaceStyle: "light"`, applied by expo-system-ui as night mode off). Verified on the SDK 58 APK after the EAS Update: dark buttons in both phone Light and Dark mode. (Unused native fallback if a future Android version ignores it: `android:windowLightNavigationBar=true` in a values-night theme via a config plugin, new build.)
- `expo-blur` installed for later (not used yet).
- Tested in Expo Go SDK 58 on Android and iPhone; Android APK built with EAS (preview, build 349b2612, runtime `f5a3e21d…`). The old SDK 57 APK (runtime `1b9df0e7…`) cannot receive SDK 58 updates.
- Cold start (verified on the phone after the EAS Update): the app now waits up to 120 s for the free API server to wake (checks `/health/live` every few seconds, shared by all requests) before showing "Can't reach Orderrite". Tested with a fake sleepy server: waking after 75 s, never waking (error at 120 s, Try again works) and already awake.

## Maintenance: smooth start-up (2026-11-19, branch `smooth-startup`)
JavaScript only (EAS Update, fingerprint unchanged `f5a3e21d…`). No white loading screen between the splash and the first screen.
- The native violet splash stays until the first screen is ready (login settings loaded, session restored, or the 120 s wait ended with an error), then fades out over 400 ms (`SplashScreen.setOptions`; Android always fades and reads only the duration).
- Not ready after 3 s: the splash fades into an identical in-app violet screen (`src/startup/StartupScreen.tsx`, same mark size and place, checked against app.json by a shared test), the waking-up hint fades in, and the screen fades out (400 ms) when the server answers. Reduce Motion: instant switches. Safety net: never longer than 130 s.
- Android buttons are white on the violet screen and set dark again when it leaves (start and end of the fade, after the splash, and 1 s later); return to the app and theme changes re-apply the wanted colour.
- Screens report "ready" with `useStartupReady()` (start screen, login).
- Verified on the Android APK (2026-11-20, EAS Update group `6f7dca09` from main, commit a8dd092, runtime `f5a3e21d…`): server awake and asleep, phone Light and Dark mode, navigation bar buttons dark after the violet screen, Reduce Motion. All passed.
- Tested in the web preview against a fake sleepy server, recording every frame: server awake, waking after 8 s and 20 s, never waking (error at 121 s, Try again works) and Reduce Motion. No white or empty frame after the violet screen appeared in any run.

## Phase 4: Admin panel, vendor dashboard and seed data
- Admin: add, approve and suspend vendors and riders. See orders. Edit city fee settings. Basic totals.
- Vendor dashboard (works on a phone browser): items (name, price, photo, sold out), open/closed toggle
- Cloudinary image uploads
- **Blurred photo placeholders with no work for vendors (planned in Phase 3):**
  - Uploads go through the API (signed upload; the Cloudinary secret stays on Render). Store the Cloudinary `public_id` (and width/height) in the database, not full URLs.
  - One shared helper builds display URLs, e.g. `…/image/upload/c_fill,g_auto,ar_16:9,w_800,q_auto,f_auto/<public_id>`.
  - The same helper builds a tiny blurred version, e.g. `…/upload/c_fill,ar_16:9,w_32,q_auto:low,e_blur:1000,f_auto/<public_id>` (about 1 KB). The app's `AppImage` already accepts it: `placeholder={{ uri }}`. Cloudinary makes and caches it on first request; nothing extra is stored.
  - The cloud name is public (fine in `EXPO_PUBLIC_` / `NEXT_PUBLIC_`); the API secret is never in the apps.
  - Category photos (if the photo tile style is chosen) are stored the same way.
- Seed data: 3 test vendors in Akure with realistic menus

## Phase 5: Customer browsing and cart
- Home with category tiles (only Food switched on), search, nearby vendors
- Vendor page with menu, cart, delivery address (map pin and saved addresses)

## Phase 6: Checkout, Paystack test payments and order statuses
- Server-calculated totals using the city fee settings
- `PaymentProvider` interface with Paystack (test mode): initialize, verify, signed and idempotent webhook, refunds
- Vendor accepts or rejects, preparing, ready. Realtime status updates (Socket.IO).
- Tests for pricing, order and payment logic

## Phase 7: Rider flow and live tracking
- Rider screens in their own folder (`apps/mobile/app/(rider)` + `src/rider`) so they can be split out later
- Rider signup and approval, online/offline, nearest-rider assignment with timeout
- Step-by-step delivery, Google Maps navigation link, live location on the customer's map, earnings

## Phase 8: Testing, polish, demo and portfolio polish
- End-to-end test order on real phones using the deployed version. Work towards 20 clean test orders.
- Bug fixes and polish
- **Portfolio README:** what it is, screenshots, architecture diagram, tech stack, live links (web, API, APK download), demo logins and the fixed code, Paystack test card details, a note that the first load can take about a minute (Render free tier), and how to run it locally
- Final secret scan of the whole repository and its history before making it public
