# CoBuddy Companion Mobile Application — React Native & TypeScript

[![React Native](https://img.shields.io/badge/React%20Native-0.86.0-61DAFB?style=flat-square&logo=react)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Redux Toolkit](https://img.shields.io/badge/Redux%20Toolkit-2.0+-764ABC?style=flat-square&logo=redux)](https://redux-toolkit.js.org/)
[![React Navigation](https://img.shields.io/badge/React%20Navigation-6.x-6B52AE?style=flat-square)](https://reactnavigation.org/)
[![License](https://img.shields.io/badge/License-Proprietary-blue.svg?style=flat-square)](LICENSE)

The **CoBuddy Companion Mobile App** is the dedicated supply-side mobile application empowering verified companions on the CoBuddy platform. Built with **React Native** and **TypeScript**, the app provides end-to-end tooling for managing companion applications, profile rates and portfolios, accepting or counter-offering customer booking requests, tracking in-person sessions with meeting check-ins, monitoring net earnings, and requesting automated bank payouts.

### Signed Android beta [v1.0.151](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.151)

[**Download Companion for ARM64**](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion_v1.0.151-arm64-v8a.apk) (62.30 MB) · [All releases](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases) · Customer [v1.0.92](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.92)

For a 64-bit ARM phone, choose **arm64-v8a**. Choose **x86_64** for an x86_64 emulator. Use **Universal** for 32-bit devices or if you are unsure. Install one APK per app.

| Android device | Download and checksum |
|:--|:--|
| 64-bit ARM phone (`arm64-v8a`) | [Download 62.30 MB](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion_v1.0.151-arm64-v8a.apk) · [SHA-256](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion_v1.0.151-arm64-v8a.apk.sha256) |
| x86_64 emulator | [Download 67.84 MB](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion_v1.0.151-x86_64.apk) · [SHA-256](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion_v1.0.151-x86_64.apk.sha256) |
| Universal | [Download 177.67 MB](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion-v1.0.151.apk) · [SHA-256](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.151/CoBuddy-Companion-v1.0.151.apk.sha256) |

**Status (Dec 27, 2026):** All **45 deep-audit bugs (`6 P0`, `17 P1`, `22 P2`)** fixed across all 5 repos + 12/12 flow-audit fixes & **Google Maps Platform unification** (`react-native-maps` `PROVIDER_GOOGLE`, zero OSM/Mercator tiles, `MAPS_CONFIGURED=false` honestly until restricted SDK key is configured): Companion [`589fa5c`](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/actions/runs/52104202341) (`v1.0.151`, CI [`52104202315`](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/actions/runs/52104202315)) · Customer [`f800bcc`](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/actions/runs/52104190354) (`v1.0.92`) · Companion BE [`b6803fc`](https://github.com/CoBuddyHQ/CoBuddyCompanionBackend/actions/runs/52104174037) (Azure HTTP 200) · Customer BE [`14a4620`](https://github.com/CoBuddyHQ/CobuddyCustomerBackend/actions/runs/52104165852) (Azure HTTP 200) · Admin [`c027d00`](https://github.com/CoBuddyHQ/CoBuddy-Admin/actions/runs/52104182612) (Verify 3/3 GREEN, Azure [`52104182588`](https://github.com/CoBuddyHQ/CoBuddy-Admin/actions/runs/52104182588) HTTP 200). Live payouts, Razorpay Route split, Google Maps billing, and Cashfree Azure egress remain **OFF / external config pending**. Physical 2-phone & Vivo Y56 Camera2 E2E remain **NOT TESTED** (`adb devices` empty).

After submitting your application, look for **Profile Under Review**. Use **Check Review Status** to refresh the decision.

---

## Table of Contents

- [1. Mobile Architecture & Component Design](#1-mobile-architecture--component-design)
- [2. Screen Flows & Core Companion Journeys](#2-screen-flows--core-companion-journeys)
- [3. Deep Technical Modules](#3-deep-technical-modules)
  - [3.1 Request & Counter-Offer Engine](#31-request--counter-offer-engine)
  - [3.2 In-Person Session Clock & OTP Check-In](#32-in-person-session-clock--otp-check-in)
  - [3.3 Earnings Dashboard & Payout Withdrawals](#33-earnings-dashboard--payout-withdrawals)
  - [3.4 Safety & SOS Emergency Dispatch](#34-safety--sos-emergency-dispatch)
- [4. Project Structure](#4-project-structure)
- [5. Navigation Graph](#5-navigation-graph)
- [6. API Client & Networking Layer](#6-api-client--networking-layer)
- [7. Local Setup & Build Guide](#7-local-setup--build-guide)
- [8. Quality Assurance & Test Standards](#8-quality-assurance--test-standards)
- [9. Android Beta Releases, CI/CD & Auto-Updates](#9-android-beta-releases-cicd--auto-updates)

---

## 1. Mobile Architecture & Component Design

```mermaid
flowchart TD
    subgraph UI["Presentation Layer"]
        Screens["Screens (Dashboard, Requests, Sessions, Earnings, Profile)"]
        Components["Component Library (RequestCard, TimerClock, PayoutModal)"]
        Nav["React Navigation (Bottom Tabs + Modal Stacks)"]
    end

    subgraph State["State Management Layer"]
        Redux["Redux Toolkit (Companion, Requests, Sessions, Wallet)"]
        MMKV["AsyncStorage & Secure Token Storage"]
    end

    subgraph Network["Network & WebSockets"]
        APIClient["CompanionApiClient (Axios + Auto-Refresh)"]
        SocketMgr["Socket.IO Client (/chat Namespace)"]
    end

    subgraph Backend["Companion Backend"]
        REST["REST API (Port 4001 / 4401)"]
        WS["WebSocket Server"]
    end

    Screens --> Components
    Screens --> Nav
    Screens --> Redux

    Redux --> MMKV
    Redux --> APIClient
    Screens --> SocketMgr

    APIClient -->|REST / HTTPS| REST
    SocketMgr -->|WSS / Real-time Events| WS
```

---

## 2. Screen Flows & Core Companion Journeys

```mermaid
flowchart LR
    subgraph Flow1["1. Auth & Verification"]
        PhoneLogin --> OTPVerify --> ApplicationForm --> DocumentKYC --> Submit
        Submit -->|Confirmed| Review["Profile Under Review"]
        Review -->|Approved| VerifiedActive
        Review -->|Changes requested| Corrections --> Submit
    end

    subgraph Flow2["2. Booking Fulfillment"]
        RequestReceived --> ViewDetails --> AcceptOrCounter --> CheckInOTP --> SessionRunning --> FinishSession
    end

    subgraph Flow3["3. Earnings & Payout"]
        SessionCompleted --> EarningsCredited --> ViewSummary --> RequestWithdrawal --> PayoutProcessed
    end
```

---

## 3. Deep Technical Modules

### 3.1 Request & Counter-Offer Engine

* **Inbound Request Processing**: Renders booking cards with customer photo, verified status, meeting activity, venue location, requested duration, and expected net earnings.
* **Counter-Offer Modal**: Allows companions to adjust requested duration or propose an alternative verified venue when scheduling conflicts arise.
* **Auto-Expiration**: Visual countdown timers notify companions before incoming requests expire (15-minute response SLA).

### 3.2 In-Person Session Clock & OTP Check-In

* **Meeting Verification**: Meeting sessions cannot start until both companion and customer enter the 4-digit check-in PIN displayed on the booking record.
* **Live Session Clock**: Displays a persistent high-precision session countdown timer with background recovery.
* **Session Finalization**: Companions conclude the session upon completion, triggering immediate S2S settlement and earnings release.

### 3.3 Earnings Dashboard & Payout Withdrawals

* **Transparent Breakdown**: Displays gross booking revenue, platform fee deduction (15%), and net companion payout (85%).
* **Payout Request Workflow**: Companions with available balance can trigger bank withdrawals directly to verified UPI IDs or bank accounts via atomic backend transactions.

### 3.4 Safety & SOS Emergency Dispatch

* **Panic Button**: Instant-access SOS trigger button accessible on all session screens.
* **Telemetry Collection**: Automatically queries GPS coordinates from device location sensors and dispatches emergency payloads to the backend and Admin Safety Operations.

---

## 4. Project Structure

```text
CoBuddyCompanion/
├── android/                       # Native Android project
├── ios/                           # Native iOS project
├── src/
│   ├── assets/                    # Icons, illustrations, brand assets
│   ├── components/                # Reusable UI component library
│   │   ├── common/                # Buttons, Inputs, Modals, Badges
│   │   ├── dashboard/             # StatCard, OnlineToggle, EarningsSummary
│   │   ├── requests/              # RequestCard, CounterOfferModal
│   │   └── sessions/              # ActiveSessionBanner, CheckInModal
│   ├── config/
│   │   └── env.ts                 # API URLs & backend host switcher
│   ├── navigation/                # React Navigation configuration
│   │   ├── AppNavigator.tsx       # Root router
│   │   └── MainTabNavigator.tsx   # Dashboard, Requests, Sessions, Earnings, Profile
│   ├── screens/                   # Screen components
│   │   ├── auth/                  # LoginScreen, OTPVerificationScreen
│   │   ├── onboarding/            # ApplicationForm, KycUploadScreen
│   │   ├── dashboard/             # DashboardScreen, StatusToggle
│   │   ├── requests/              # RequestsScreen, RequestDetailScreen
│   │   ├── sessions/              # SessionsScreen, ActiveSessionScreen
│   │   ├── earnings/              # EarningsDashboardScreen, PayoutScreen
│   │   └── profile/               # ProfileScreen, EditRatesScreen
│   ├── services/                  # API client & socket connections
│   │   ├── api/                   # Companion API service definitions
│   │   └── socket/                # Chat socket listener
│   ├── store/                     # Redux slices and stores
│   └── theme/                     # Typography, dark palette, spacing
├── __tests__/                     # Jest unit test suites
├── App.tsx                        # Main application entry component
├── package.json                   # Dependencies & npm scripts
└── tsconfig.json                  # TypeScript compiler settings
```

---

## 5. Navigation Graph

```text
AppNavigator
 ├── AuthStack
 │    ├── LoginScreen
 │    └── OTPVerificationScreen
 ├── OnboardingStack
 │    ├── ApplicationFormScreen
 │    ├── DocumentKycScreen
 │    └── VerificationPendingScreen
 ├── MainTabNavigator (Bottom Tabs)
 │    ├── DashboardScreen (Tab 1)
 │    ├── RequestsScreen (Tab 2)
 │    ├── SessionsScreen (Tab 3)
 │    ├── EarningsScreen (Tab 4)
 │    └── ProfileScreen (Tab 5)
 └── DetailModals
      ├── RequestDetailModal
      ├── CounterOfferModal
      └── PayoutRequestModal
```

---

## 6. API Client & Networking Layer

* **Base URL Resolution**: Connects to `http://10.0.2.2:4001/api/v1` on Android Emulators or remote staging/production endpoints.
* **Session Authorization**: Automatically injects Companion JWT access tokens on every request.
* **Token Rotation**: Transparently refreshes expired sessions using background refresh token exchanges without disrupting user workflows.

---

## 7. Local Setup & Build Guide

### Prerequisites
* Node.js $\ge$ 20.x
* JDK 17 & Android Studio
* Xcode $\ge$ 15 (macOS)
* React Native CLI

### Setup Instructions

1. **Install Dependencies**:
   ```bash
   cd CoBuddyCompanion
   npm install
   ```

2. **Configure Environment Variables**:
   Create `.env` in the project root:
   ```env
   COMPANION_API_URL=http://10.0.2.2:4001/api/v1
   SOCKET_URL=http://10.0.2.2:4001
   ENABLE_LOGGING=true
   ```

3. **Start Metro Bundler**:
   ```bash
   npm start
   ```

4. **Launch on Android**:
   ```bash
   npm run android
   ```

5. **Launch on iOS**:
   ```bash
   npm run ios
   ```

---

## 8. Quality Assurance & Test Standards

```bash
# Run unit tests
npm test

# Run TypeScript type check
npx tsc --noEmit
```
* TypeScript passed. All 213 tests in 40 Jest suites passed in CI for [v1.0.105](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.105).

---

## 9. Android Beta Releases, CI/CD & Auto-Updates

* [**Download Companion for ARM64**](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/download/v1.0.105/CoBuddy-Companion_v1.0.105-arm64-v8a.apk) · [Other builds and checksums](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.105)
* **Automated CI/CD Workflows**:
  * [CoBuddy Companion Android Beta Release](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/actions/workflows/android-beta-release.yml) — validates TypeScript + Jest, restores the signing keystore from `COBUDDY_RELEASE_*` secrets, compiles & signs the release APK, saves the APK as a workflow artifact, and publishes versioned pre-releases (`v1.0.<run_number>`).
  * [CoBuddy Companion Mobile CI](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/actions/workflows/mobile-ci.yml) — fast PR/push TypeScript & Jest verification.
* [GitHubUpdatePrompt](src/components/system/GitHubUpdatePrompt.tsx) checks the [release feed](src/services/releaseUpdates.ts) at launch and on return to the foreground. It selects the matching APK when available, falling back to Universal. Older builds offer Universal on the first update. Android asks for installation confirmation.
* **Signing & Release Setup Guide**: See [docs/ANDROID_AUTO_UPDATE.md](docs/ANDROID_AUTO_UPDATE.md).
* **Customer App & Organization**: [CoBuddy Customer Repository](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration) · [Customer Releases](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases) · [CoBuddyHQ Overview](https://github.com/CoBuddyHQ)

---

## 10. Current Deployment & Auth Notes (December 2026)

* **Azure Companion API**: `https://cobuddy-companion-api-avinash-huhdawdkgjhedsgy.indiasouthcentral-01.azurewebsites.net/api/v1`
* **OTP Login Status**:
  * **Hosted Azure (`cobuddy-companion-api-avinash`)**: `docker-entrypoint.sh` unconditionally sets `NODE_ENV=production` and `OTP_TEST_BYPASS_ENABLED=false` (and unsets `OTP_TEST_ALLOWED_PHONES`) whenever `WEBSITE_SITE_NAME` is set. Without MSG91 credentials configured on Azure, `/api/v1/auth/companion/otp/send` returns `503 SERVICE_UNAVAILABLE` — bypass test OTP login is **not** active on Azure.
  * **Local Development (`:4001`)**: With `NODE_ENV=development`, `OTP_TEST_BYPASS_ENABLED=true`, and `OTP_TEST_ALLOWED_PHONES` set, QA bypass OTP login succeeds (`200`).
* **Recent Verified Fixes (PR #29 + follow-up)**:
  * Reconciled stale active-session banner, improved Requests inbox filters (`tune` icon and non-clipping empty state), added Booking ID on Check-In, and fixed `EditBasicProfile` avatar display.
  * Masked OTP phone numbers via shared `maskPhone()` (`+91 ••••••2398`), fixed bare 4-digit bank account masking (`Savings •••• 2398`), wired `?period=week|month` on Performance Insights, enabled Support help-article search and removed hardcoded `'TKT-001'` ticket fallback, labeled unbundled app locales (`bn`, `gu`, `hi`, `mr`) as coming soon, added scroll/text-wrap fixes on `TravelRadiusPreferenceScreen` and `AvailabilityConflictScreen`, cleaned notification double spacing, and formatted cancellation reason labels (`Personal emergency`).

---

## 11. December 17, 2026 Update — Honest KYC, Push UX, Uploads & Safety Fixes

* **Mobile Push & Heads-Up Notification UX**: Added native Android `CoBuddyNotificationsModule` (7 `IMPORTANCE_HIGH` channels + local system-tray alerts + tap intent forwarding), top-level `registerCompanionBackgroundMessageHandler()` in `index.js`, dark-and-gold `NotificationBannerHost`, Socket.IO live alert triggers, OS permission prompt card in `NotificationCenterScreen`, and `notificationStore` rollback + Retry banner on failed `markAsRead`/`markAllAsRead`. *(Place `android/app/google-services.json` and configure `FIREBASE_*` backend vars for closed-app FCM delivery.)*
* **Honest KYC & Safety States**: `LivenessDetectionScreen` now reads backend `livenessCheck` (`Selfie Received · Under Review`, `Liveness Verified`, `Retake Required`) instead of faking completion; `VerificationPendingScreen` shows Pending Step & Next Action; `GalleryPhotoManagerScreen` shows per-photo match/pending status badges; `LiveLocationSharingScreen` clearly marks emergency-contact GPS dispatch as not configured yet instead of showing a misleading ON toggle.
* **Uploads, Earnings & Accessibility**: Android 13+ System Photo Picker, compression & `60s` upload timeouts, double-tap guard on `ProfilePhotoUploadScreen`, image preview in `IncidentEvidenceUploadScreen`, transparent Gross/Pending/Hold/Net card on `EarningsDashboardScreen`, and preview-only disclosure + visual preview on `AccessibilitySettingsScreen`.
* See [Android beta releases](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases) for versioned APKs and checksums.
* **Verification**: `tsc --noEmit` exit `0`, Jest **33/33 suites (182/182 tests) PASS**.

---

## 12. December 20, 2026 Update — KoBuddy Rebrand, KB Icon, Login UX, P0/P1 Audit & Review Flow

* **KoBuddy Display Rebrand & Dual KB Icon**: App launcher label updated to **KoBuddy Companion** (`strings.xml`, 166 i18n strings) with the new **navy-on-gold KB** adaptive icon (`com.cobuddycompanion` package ID and release signing key preserved for in-place updates).
* **Login & Dual KYC Fixes**: Fixed `PhoneLoginScreen` auto-scroll clipping, server-error input border, and placeholder helpline; added **DigiLocker | Upload Photo** dual KYC tabs, Profile → Identity Verification entry, real `ResubmitVerificationScreen` upload + `KycService.resubmit`, `AddressVerificationScreen` local URI fallback removal, and `BankAccountVerificationScreen` HTTP `503` pending-verification progression (keeping `bankVerified` strictly `false` until verified).
* **Submit → Review Pending → Auto Home Dashboard (`7ff344f`)**: `VerificationNavigator` now lands directly on `ProfileReviewPendingScreen` after submit; added 15s foreground polling + `AppState` resume check to transition automatically straight into `MainApp` (`DashboardTab` / `ProfileTab`) on Admin approval.
* **P0/P1 Audit Fixes**: Fixed `authStore` pending/rejected routing, `OTPVerificationScreen` resend `digitsRef` reset, `ConfirmPINScreen` double-tap lock, `safetyStore` / `SafetyTimerScreen` / `SOSConfirmationScreen` SOS false-success guards, `SessionDetailScreen` / `SessionCompleteScreen` / `CustomerNoShowScreen` / `CustomerProfileSafetySummaryScreen`, `sessionStore` chat scoping, `earningsStore` `todayEarnings` & tx dedup, `NewBookingRequestDetailScreen` status guard, `ReviewsDashboardScreen` fetch, `PerformanceInsightsScreen` real API states, `TrustScoreImprovementTasksScreen`, `BioIntroductionScreen`, and `WorkPreferenceScreen`.
* **Verification**: `tsc --noEmit` exit `0`, Jest **33/33 suites (182/182 tests) PASS**; published APK [v1.0.92](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.92) (`128.9 MB`, from `7ff344f`, run [`50646494980`](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/actions/runs/50646494980)).

---

## 13. December 21, 2026 Update — Cashfree Bank Wiring, Validation Audit, Gallery & Themed Alerts

* **`AddBankAccountScreen` → `BankAccountVerificationScreen` & `BankDetailsScreen`**: Added memory-only `transientBankVerification` helper (cleared after verification or unmount; never persisted in Zustand/AsyncStorage/navigation params), wired **Verify Bank** to `POST /companion/kyc/bank/verify`, added masked re-entry on reopened screens, and rendered distinct states (`Verified`, `Sandbox Validated (Test)`, `Invalid`, `Pending / Unavailable`) without treating sandbox results as live verification.
* **Manage Gallery Multi-Select, Avatar Sync & Themed Alerts**: Aligned the `10 MB` cap in `mediaPicker.ts`, added double-tap `uploadLockRef`, `44×44` delete targets, accessible status/retry cards, clean cover-photo tips, and expanded `galleryMultiAndLifecycle.test.ts`; synced avatar updates across `AccountSettingsScreen`, `HomeDashboardScreen`, and profile screens; added dark-gold `ThemedAlertHost`; removed bypass controls from `ProfileReviewPendingScreen` / `VerificationHubScreen`; added in-app legal-policy fallback, responsive `BlockTimeDayOffScreen` date fields, and deduplicated `EditServiceAreasScreen` counter.
* **Form Validation Audit**: Hardened `src/utils/validators.ts` (Cashfree 6–40 alphanum bank account, UPI regex, PAN/GST cross-field state-code match, Unicode/mononym names, `NaN` DOB guard, phone normalization, trimmed PIN match) plus auth, KYC, bio, pricing, address, readiness, and bank screens.
* **Verification**: `tsc --noEmit` exit `0`, Jest **38/38 suites (194/194 tests) PASS**. Pushing to `main` triggers [android-beta-release.yml](.github/workflows/android-beta-release.yml) and [mobile-ci.yml](.github/workflows/mobile-ci.yml).
* **MSG91 Invisible-Verified Follow-Up (Dec 21, 2026)**: Fixed `msg91-widget.ts` rejecting MSG91's `invisibleVerified: true` response (which showed `"Unable to send a verification SMS. Please try again."` because `invisible: 1` is active on the widget). Valid widget tokens are now forwarded to server-side `POST /api/v1/auth/companion/otp/widget/verify` (no OTP bypass), `authStore.ts` shares `completeVerifiedAuth`, `PhoneLoginScreen` clears stale errors immediately on retry, and CAPTCHA/provider errors map to safe non-leaking copy. Re-verified: `tsc --noEmit` exit `0`, focused auth/MSG91 Jest **5/5 suites (22/22 PASS)**.

---

## 14. December 21, 2026 (Batch 2) — Native Biometric App Lock, Dark/Light Theme, Gallery & Bank Fixes

* **Native Android Biometric Lock & `FLAG_SECURE`**: Added `CoBuddyBiometricModule.kt` (`androidx.biometric:biometric:1.1.0`, `USE_BIOMETRIC`), `biometricService.ts`, `appLockStore.ts`, and `AppLockGate.tsx`. Wired `BiometricSetupScreen` to check real sensor availability and added **Fingerprint / Device App Lock**, **Auto-Lock Timeout**, and **Hide Screen in App Switcher (`FLAG_SECURE`)** directly in `AccountSettingsScreen`.
* **Real Dark / Light Theme Toggle**: Added `lightColors`/`useThemeColors()` driven by `uiStore.isDarkMode` so the existing **Dark Mode** switch in `AccountSettingsScreen` updates `NavigationContainer`, `StatusBar`, `AppLockGate`, and `AccountSettingsScreen` live.
* **Gallery, Bank & Payout Accuracy**: Stopped `profileStore.uploadGalleryPhoto` from overwriting server gallery rows with `10.0.2.2` URIs; fixed `applicationStore` hydrating `bankVerified`/`upiVerified` from `completedModules`; surfaced Cashfree IP-whitelist `503` honestly in `errorHandler.ts` & `BankAccountVerificationScreen`; updated `PayoutRequestScreen` to show amber `Pending` instead of fake green `Verified` when `bankVerified === false` and preserved alphanumeric last-4 chars.
* **Verification & Follow-Up (`440f873`)**: `tsc --noEmit` exit `0`; full Jest **40/40 suites (203/203 tests) PASS**, Mobile CI `50729446085` **success**. Fixed cross-account `bankVerified` leak when backend `completedModules` omits `bankVerified` (caught by `accountIsolation.test.ts`). Published APK: [v1.0.99](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.99) (run `50729446166` **success**, `440f873`, native `CoBuddyBiometricModule` compiled) · Paired Customer: [v1.0.44](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.44).


---

## 15. December 21, 2026 (Batch 3) — Full-App Dark/Light Theme, Screenshots Enabled, Biometric & Background Calling

* **Live Dark / Light Theme Across All Screens**: Expanded semantic tokens (`onGold`, `inputBg`, `glassBg`, `glassBorder*`, `hairline`, `subtleTint`, `switchTrack*`), added explicit `uiStore.hydrate()` + `useThemedStyles()`, converted `177` screens/components via `ts-morph` AST codemod + `4,478` inline JSX/style lines reactive, and fixed `onGold` contrast on `ActionButton`, `ThemedAlertHost`, `ChangePinScreen`, and `PrivacyControlsScreen`.
* **Screenshot Blocking (`FLAG_SECURE`) Removed & Biometric Fixes**: `MainActivity.onCreate()` and `hydrate()` always clear `FLAG_SECURE`; removed screenshot-blocking toggle; added `Lifecycle.State.RESUMED` check in `CoBuddyBiometricModule.kt`, `authInFlight`/`suppressLockUntil` loop prevention, retry timer on `ACTIVITY_NOT_READY`, logout lock reset, and honest `BiometricSetupScreen` copy/loading state.
* **Settings Reorganized**: Grouped `APPEARANCE`, **`SECURITY & PRIVACY`** (`Fingerprint / Device App Lock`, `Auto-Lock Timeout`, `Change PIN`, `Privacy Controls`), `ACCOUNT`, `PREFERENCES`, `ABOUT & SUPPORT`, and `DANGER ZONE` cleanly in `AccountSettingsScreen.tsx` with accurate PIN labels.
* **Calling Background Support & Bug Fixes**: Added `CallForegroundService.kt` (`foregroundServiceType="microphone"` with Hang Up action), upgraded `CallAudioModule.kt` (thread-safe lock, audio focus abandon + listener, headset/Bluetooth priority on API 31+, looping ringtone respecting `ringerMode`, proximity screen-off wake lock, `invalidate()` cleanup), added `ACCESS_NETWORK_STATE`, `BLUETOOTH_CONNECT`, `WAKE_LOCK`, `FOREGROUND_SERVICE_MICROPHONE`, `USE_FULL_SCREEN_INTENT` (no `READ_CONTACTS`), added `ActiveCallBanner.tsx`, fixed stale `'ended'` auto-close, removed unused `getCallToken()`, fixed `IncomingCallScreen` accept/decline race, `gestureEnabled: false`, dynamic JWT sockets, post-`await` `callId` guards, ICE-restart SDP dedup, and `resetForLogout()`.
* **Verification**: `tsc --noEmit` exit `0`; full Jest **40/40 suites (213/213 tests) PASS**. Published: [v1.0.103](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.103) (run `50743017463` **success**, `44d109a`, ARM64 `47.32 MB` / x86_64 `51.67 MB` / Universal `135.24 MB`) · Paired Customer: [v1.0.49](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.49) (run `50742995620` **success**, `e53f2cd`) · Azure deploys: Companion `50742977870`, Customer `50742969401` (**success**).

---

## 16. December 21, 2026 (Batch 4) — Calling UI Redesign, Video Calls, Chat Ticks/Edit/Unsend, Sessions & Permissions

* **Calling UI/UX Redesign & Video Calling (`InSessionCallScreen.tsx`, `IncomingCallScreen.tsx`, `callManager.ts`)**: Reactive Dark/Light theme, centered concentric pulse rings, single status pill, `<RTCView>` remote + local PiP + flip/toggle camera + audio→video upgrade consent modal, clear earpiece/speaker icons, fixed light-mode contrast, WebRTC race & API 30+ `RECORD_AUDIO` FGS crash fixes, `Return`/`Hang Up` notification actions (`CallForegroundService.kt`), and event-driven `ActiveCallBanner.tsx` (`zIndex: 10000`).
* **New Settings Screens (`AccountSettingsScreen.tsx`)**: Added **`AppPermissionsScreen.tsx`** (one-tap Allow / Open Settings for Notifications, Microphone, Camera, Location, Photos & Media, Bluetooth Audio — no `READ_CONTACTS`) and **`ActiveSessionsScreen.tsx`** (active devices list, single logout, Log Out All Other Devices).
* **Chat Ticks, Edit & Unsend (`InSessionChatScreen.tsx`, `sessionStore.ts`)**: Sent/delivered/double-blue (`#0284C7`) ticks, `markChatRead`, long-press **Edit** & **Unsend for Everyone** modals, `edited` label, unsent tombstone, themed header, `React.memo(Bubble)`, and Video Call button.
* **Session Isolation, Gallery & Latency**: `logout(skipServerRevoke?)` with `@cb_device_id`, `session_revoked` Socket.IO handling, fixed `deleteGalleryPhoto` to refresh authoritative DB rows, `transports: ['websocket', 'polling']`, deduped `fetchUpcomingSessions()`, and socket-gated `AppState`-aware fallback polls.
* **Verification**: `tsc --noEmit` exit `0`; CI Jest **40/40 suites (213/213 tests) PASS**, Mobile CI `50750786979` **success**. Published: [v1.0.104](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.104) (run `50750786933` **success**, `d9112dd`, ARM64 `47.36 MB` / x86_64 `51.71 MB` / Universal `135.29 MB`) · Paired Customer: [v1.0.50](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.50) (run `50750774625` **success**, `5db65f9`) · Azure deploys: Companion `50751186666`, Customer `50751176518` (**success**).

---

## 17. December 21, 2026 (Batch 4.1) — Video Calling Removed (Redesigned Voice Calling Kept)

* **Removed Video Calling**: Removed `FOREGROUND_SERVICE_CAMERA` and `camera` FGS type from `AndroidManifest.xml`/`CallForegroundService.kt`, removed `<RTCView>` / camera toggle / flip / audio→video upgrade modal from `InSessionCallScreen.tsx` (retaining the redesigned Dark/Light voice UI), removed Video Call button from `InSessionChatScreen.tsx`, simplified `callManager.ts` + `ActiveCallBanner.tsx` + `IncomingCallScreen.tsx` + `navigation.types.ts` to audio-only, and updated `AppPermissionsScreen.tsx` copy (Camera kept solely for live selfie KYC & profile photos).
* **Published**: [v1.0.105](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.105) (run `50755164094` **success**, `40b7d9d`, ARM64 `47.35 MB` / x86_64 `51.70 MB` / Universal `135.27 MB`) · Paired Customer: [v1.0.51](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.51) (run `50755154072` **success**, `0d4f8f5`) · Azure deploys: Companion `50755142639`, Customer `50755133894` (**success**).

---

## Batch 5 — December 24, 2026: Cashfree UPI VPA Verify & RazorpayX Bank/UPI Payout UI

* **Published**: [v1.0.106](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.106) (run `51619672184` **success**, `cc28d57`, ARM64 `47.36 MB` / x86_64 `51.70 MB` / Universal `135.28 MB`) · Paired Customer: [v1.0.52](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.52) (run `51619659265` **success**, `03aecd0`) · Azure deploys: Companion `51620858805` (`a47527e`), Customer `51620590339` (`d91bac6`).
* **UPI Verification (`UPIDetailsScreen.tsx`, `kyc.service.ts`)**: Added **Verify UPI (Cashfree Secure ID)** action calling `POST /companion/kyc/upi/verify` with explicit consent, immediate raw VPA clear, and distinct Sandbox/Live/Error notices.
* **Bank / UPI Payout Selector (`PayoutRequestScreen.tsx`, `PayoutReviewScreen.tsx`, `earnings.service.ts`)**: Reads `GET /companion/earnings/payout/config`, displays **`TEST MODE – NO REAL TRANSFER`** banner in Test Mode, supports **Bank (`IMPS/NEFT`)** and eligibility-gated **UPI (`VPA`)**, and isolated dummy balance for local/test demos.

---

## Batch 6 — December 25, 2026: Live Maps, Guided Liveness, Session Extension Sync, 3-Mode Theme, KYC Status, App Lock & Accessibility/Hindi

* **Published**: [v1.0.107](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.107) (run `51645487797`, merge `8c4db3b`, ARM64 `47.42 MB` / x86_64 `51.76 MB` / Universal `135.34 MB`) · Paired Customer: [v1.0.53](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.53) (run `51645620786`, merge `528cdfd`) · Azure deploys: Companion `51645418643` (`558fb6c`), Customer `51645392901` (`65905e5`), Admin `51645844493` (`7b364bd`).

* **Note (Dec 27, 2026):** Replaced all OSM slippy tiles/Mercator math in `InteractiveSlippyMap.tsx` & `mapGeometry.ts` with `react-native-maps` (`PROVIDER_GOOGLE`) + honest address-only fallback when `GOOGLE_MAPS_ANDROID_API_KEY` is unset; updated `VenueMeetingPointDetailScreen.tsx`, `socket.service.ts` explicit `consentGranted`, and honest SOS copy (`c37d3c6`, `v1.0.149`).
* **Map & Route Proxy (`src/services/api/services/maps.service.ts`, `InteractiveSlippyMap.tsx`)**: Extended `InteractiveSlippyMap` with `secondaryPin` (venue pin), `routePoints`, and `hintOverride` telemetry pill.
* **Authorized GPS Sharing (`LiveLocationSharingScreen.tsx`, `authStore.ts`, `sessionStore.ts`)**: Replaced static dot grid with live `InteractiveSlippyMap` + cached Routes v2 ETA (recalculated only after >250m movement), explicit foreground-only disclosure, dual REST + Socket.IO streaming, external Google Maps navigation, and explicit `LocationModule.stopWatch()` on logout and terminal session actions (`endSession`, `endEarly`, `cancelSession`).
* **Verification**: `tsc --noEmit` (`0`), Jest **4/4 suites (12/12 tests) PASS**. Released to `main` (Batch 6).


---

## 21. December 24, 2026 (Released) — Front-Camera-Only Selfie Capture & Guided Liveness UI

* **Front Camera Fix (`src/utils/mediaPicker.ts`)**: Added `captureFrontSelfie()` forcing `cameraType: 'front'`, `quality: 0.9`, `saveToPhotos: false`, `includeBase64: false`; never falls back to rear camera when front camera is unavailable; rejects HEIC.
* **Guided Liveness Overlay (`src/utils/livenessGuide.ts`, `src/components/kyc/LivenessOverlay.tsx`, `SelfieCaptureScreen.tsx`, `LivenessDetectionScreen.tsx`, `kyc.service.ts`, `endpoints.ts`)**: Explicit biometric consent gate, animated oval face-outline overlay, all 6 accessible prompts, step progress, single front-camera selfie bound to `/companion/kyc/liveness/session` + `/companion/kyc/liveness/verify`, AppState resume handling, DOB 18+ display, and honest `Under Review` / `Retake Required` / `Liveness Verified` states (never marks sandbox/unconfigured as approved).
* **Verification**: `tsc --noEmit` exit `0`; Jest **1/1 suite (3/3 tests) PASS**; secret scan **0 hits**. Real Android ML Kit/anti-spoofing device pass remains **BLOCKED** pending native camera SDK & provider config. Released to `main` (Batch 6).

### Authoritative Session Extension Lifecycle & Cross-App Timer Sync

- **Root Cause Fixed (Released Dec 25, 2026)**: Removed direct unverified `extendSession` bypasses and immediate local timer increments on both mobile apps. Fixed Customer `sessionClock.ts` double-counting `extensionMinutes` when `endsAt` is present.
- **Approval + Payment-Gated Flow**: Customer requests quote (`POST /sessions/:id/extensions/quote`) → creates `PENDING` extension (`POST /sessions/:id/extensions`, timer unchanged) → Companion receives real-time `session:extension_requested` modal/notification with **Accept / Decline** + expiry countdown → Customer pays via verified **Razorpay Checkout** (`EXT:<extId>`) or isolated **CoBuddy Credits** bucket → Only upon verified settlement does one authoritative server `endsAt` timestamp update and broadcast (`session:updated` + `serverTime`) to Customer, Companion, and Admin (`EXTENDED` with updated `endTime`, `durationMins`, and amounts).
- **Clock-Skew Sync & Recovery**: Both apps compute remaining time from `endsAt` + `serverTime` offset, recover open requests on `AppState` resume/reconnect/polling, and auto-expire open requests when a session ends or cancels.

### Global 3-Mode Theme & Companion Identity Status

- **Appearance (Light / Dark / System Default)**: Both Customer and Companion apps now persist a 3-mode theme preference (`light`, `dark`, `system`) across restarts and account sessions, reacting immediately to OS theme changes via `Appearance.addChangeListener`. Replaced hardcoded dark-only colors in `GitHubUpdatePrompt`, `LiveBookingMapCard` (plus dark/light CartoDB tiles), and Companion `ActiveSessionScreen`. Added optional `CoBuddySystemUi` Android system-bar sync (takes effect on rebuilt APKs).
- **Companion Identity & KYC Status Screen**: `Profile > More > Identity Verification (KYC)` now opens a read-only `IdentityVerificationStatusScreen` backed by `kycSummary` in `GET /companion/kyc/status` — showing separate statuses for Aadhaar/Govt ID, Selfie/Liveness, PAN, Bank payout, and UPI payout, masked details only, sandbox/demo badge, rejection reason + resubmit, remaining steps, and retry on network errors (never auto-restarts KYC when verified).

### Settings Consolidation, Accessibility & Hindi/English Language

- **Security (`AccountSettingsScreen.tsx`, `AppLockScreen.tsx`)**: Removed the duplicate standalone `Change PIN` row and inline lock controls from `Settings > Security & Privacy`. Consolidated biometric/device App Lock toggle, auto-lock timeout selector, and `Change PIN` (with existing PIN verification) into the dedicated `AppLockScreen` (`Routes.APP_LOCK`). Preserved App Lock & biometric protection.
- **Text Size & High Contrast (`uiStore.ts`, `colors.ts`, `AccessibilitySettingsScreen.tsx`)**: Added **`Extra Large`** (`1.3×`) alongside `Small` (`0.9×`), `Default` (`1.0×`), and `Large` (`1.15×`) in a 2×2 responsive grid. Fixed `getSafeMaxFontSizeMultiplier()` to respect Android system font scaling on `Default` (up to `1.45×`) while preventing double-scaling on `Large`/`Extra Large`. Wired global high-contrast overrides (`getThemeColors(isDark, highContrast)`) and `useTextScale()` across Settings, `AppLockScreen`, `AppHeader`, and `BottomTabBar`.
- **Global App Language (`hi.json`, `i18n/index.ts`, `AppLanguageSettingsScreen.tsx`, `BottomTabBar.tsx`)**: Added bundled Hindi (`hi`) translations alongside English (`en`) with `fallbackLng: 'en'`. Fixed `BottomTabBar` module-time translation bug so tabs update immediately without restart. Bundled `en`/`hi` remain selectable offline; unbundled regional languages display `"Coming soon (English fallback)"`; offline backend sync failures show an explicit saved-locally alert; Spoken Languages (`Routes.EDIT_LANGUAGES`) stay separate.
- **Settings Audit Fixes**: Migrated `NotificationPreferencesScreen` & `AccountSettingsScreen` off static `colors.*`, fixed `DataDownloadScreen` CTA contrast (`onGold`), fixed `BankDetailsScreen` hardcoded dark input background (`#0D1B2E`), replaced `#E74C3C` in `ChangePinScreen`, updated `PrivacyControlsScreen` `showInSearch` copy (in-app discovery instead of Google search), displayed `v${CURRENT_RELEASE_VERSION}` in Settings, and added `useSettingsStore.resetSettings()` inside `authStore` logout for account isolation.

---

## Batch 7 — December 25, 2026: Native Front-Camera ML Kit Liveness, Full Theme/Contrast Sweep, Save & Exit & OTP Fixes

* **Published**: [v1.0.121](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.121) (`e93c997`, run `51660167360` **success**, Mobile CI `51660167415` & CodeQL `51660167395` **success**, ARM64 `58.02 MB` / x86_64 `63.29 MB` / Universal `165.65 MB`; includes Batch 7 `68b973f`, `677a639`, and PR #37 Google Maven fix) · Paired Customer: [v1.0.54](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.54) (`23cd387`, run `51656994577` **success**) · Azure deploys: Companion BE `bdff811` (`51656980860`, `/health` `200`), Customer BE `ceb1673` (`51656971307`, `/health` `200`).
* **In-App Front-Camera Liveness (`CoBuddyLivenessCamera*`, `FaceOvalOverlayView.kt`, `LiveSelfieCameraModal.tsx`, `livenessGuide.ts`)**: Replaced external system camera picker on `SelfieCaptureScreen` and `LivenessDetectionScreen` with CameraX `1.4.2` + bundled Google ML Kit `16.1.7` (`DEFAULT_FRONT_CAMERA` only, zero rear fallback), oval cutout + animated progress arc, real-time yaw/pitch/blink/lighting/blur/single-face state machine (no timer bypass), single auto-capture into private `cacheDir`, immediate camera release, and temp-file cleanup.
* **Full Theme, Contrast, OTP & Navigation Fixes**: Migrated remaining static screens & shared overlays, replaced 191 foreground `color: _tc.rootBg` → `_tc.onGold` across 88 files, fixed `ProfileReviewPendingScreen` reactive step colors, fixed `GovernmentIDTypeScreen` DigiLocker contrast/error button & `typography.ts` explicit `fontWeight`, fixed `ApplicationNavigator` `Save & Exit` draft navigation, and fixed `OTPVerificationScreen` single-back navigation with standalone `useEffect` + `BackHandler`.
* **Status**: Typecheck, 44 Jest suites, Kotlin compile, Mobile CI, CodeQL, and release APKs **PASS**. Real physical Android device tests remain **NOT TESTED** until tested on an attached phone.

---

## Batch 16 — December 25, 2026: Light Mode Contrast, Step 4 Capture Fix & Profile Change Review Workflow

* **Published**: [v1.0.124](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.124) (`8d5467d`, run `51755439835` **success**, CI `51755439795` **success**, ARM64 `58.02 MB` / x86_64 `63.29 MB` / Universal `165.66 MB`) · Paired Customer: [v1.0.64](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.64) (`7634f41`, run `51755430993` **success**) · Azure deploys: Companion BE `121d7bc` (`51755412514`), Customer BE `06b4e57` (`51755403750`), Admin `5125e35` (Verify `51756184585` **success**).
* **Key Fixes**: Light Mode card/checkbox/disclaimer contrast in `TermsConsentScreen` & `RoleConfirmationScreen` (`v1.0.122`, verified on `emulator-5556`); Step 4 auto-capture camera lifecycle fix (`v1.0.123`); Identity Re-Verification Request form & status card in `EditBasicProfileScreen` (`v1.0.124`).
* **Open / Blocked**: Cashfree Sandbox IP whitelist (`152.58.25.22`, HTTP `403`); physical Vivo Y56 camera test pending USB attachment.

---

## Batch 17 — December 25, 2026: ActionButton Clipping Fix, Free Razorpay IFSC & Fail-Closed Bank Verification

* **Published**: [v1.0.125](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.125) (`4f4ff8e`, run `51760615699` **success**, ARM64 `58.03 MB` / x86_64 `63.29 MB` / Universal `165.66 MB`) · Paired Customer: [v1.0.65](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.65) (`b95ad85`, run `51760605682` **success**) · Backends: Companion BE `2b13a2b`, Customer BE `25ccdde`, Admin `2cb28b1`.
* **Key Fixes**: Aligned `typography.buttonLg` to `Inter-Bold` matching `fontWeight: '700'` and added `flexShrink: 1, paddingHorizontal: 2, includeFontPadding: false` in `ActionButton` (root cause of `"Verify Bank"` truncating on Android; verified `Let's Begin ->` live on `emulator-5556` `versionCode=100125`). Companion BE adds free live Razorpay IFSC lookup (`GET /companion/kyc/ifsc/:ifsc`, existence-only), removes fake `local_sandbox` bank verification, and aligns MSG91 env names.
* **Tests**: Companion App `45/45` suites (`236/236` tests) **PASS** · Companion BE `47/47` suites (`261/261` tests) **PASS**.

---

## Batch 18 — December 25, 2026: Single-Line Verify Bank, Phase 4 Bank Gate & Sandbox Real-Data Guard

* **Published**: [v1.0.127](https://github.com/CoBuddyHQ/CoBuddyCompanion-Integration/releases/tag/v1.0.127) (`5b90489`, Mobile CI `51765731304` **success**, ARM64 `58.03 MB` / x86_64 `63.30 MB` / Universal `165.66 MB`) · Paired Customer: [v1.0.67](https://github.com/CoBuddyHQ/CobuddyCustomerIntegration/releases/tag/v1.0.67) (`651db83`, run `51766590578` **success**).
* **Fixes**: `ActionButton` `numberOfLines={1}` + `adjustsFontSizeToFit` (`Verify Bank` single line); `BankAccountVerificationScreen` scroll + inline footer validation banner; `applicationReadinessSelector.ts` aligned with backend `completedModules.includes('bank')` (Admin review submission unblocked while payouts stay hard-blocked on `bankVerified===true`).
* **Backend (`42dbf95`, `99c1a93`)**: Hardened `isolated_qa` fixture guards (zero live KYC writes) & blocked real bank accounts/VPAs in Cashfree Sandbox mode (`49/49` suites, `270/270` **PASS**).
