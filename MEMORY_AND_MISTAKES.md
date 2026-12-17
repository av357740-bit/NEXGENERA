# NextGenEra AI Cyber — Permanent Memory & Mistakes Ledger (`MEMORY_AND_MISTAKES.md`)

> **MANDATORY FIRST-READ RULE**: Before starting ANY new task, feature, bug fix, or response, read this file first so every standing user rule, architectural preference, and past mistake prevention rule is strictly honored.

---

## Part 1 — Permanent Standing Rules & User Preferences (Memory)

1. **Ask Before Unsolicited Changes**: Never alter unrelated working features, core portal structure, or code size unnecessarily. Implement strictly what is requested while preserving existing functionality 100%.
2. **Mobile + PC + Android APK + PWA Parity (Mandatory Even If Unasked)**:
   - Every change MUST look and work cleanly on Mobile (`360px–430px`), Android Chrome "Desktop site" mode (`980px`), Desktop PC (`1440px+`), Offline PWA, and Android APK WebView.
   - Mobile density must match the crisp Current Affairs scale (no oversized zoomed-in fonts, zero horizontal overflow, $\ge 44\text{px}$ touch targets).
   - Desktop multi-column layouts must engage cleanly at `960px` so Android Chrome's `980px` "Desktop site" renders authentic desktop views instead of a zoomed-out mobile column.
3. **100% Free Only (Zero Paid Features)**: Never introduce paid APIs, paid hosting dependencies, or paid build services. Always use the strongest free-tier or open-source zero-cost options (e.g., GitHub Actions free Ubuntu runners for Android APK builds).
4. **Offline-First PWA & Android Compatibility**: Preserve Service Worker offline caching, `localStorage` offline bookmarks/attempt history, and Android WebView local offline fallback so the app works reliably even without internet.
5. **Automatic Portal Updates Log (`shared/version.ts`)**: Every significant upgrade or fix MUST automatically be recorded in `CHANGELOG_ENTRIES` without waiting for the user to ask.
6. **Hindi Devanagari Final Response**: Always explain completed work clearly in **Hindi Devanagari** (natural Hindi-English mix for technical terms).
7. **Zero Visible Code Boxes on Public UI**: Never show raw TypeScript/JSON/code snippets or mechanical prefixes (`const portal`, `MOD::`, `SYS::`) on public pages.
8. **Authentic Exam-Hall CBT Fidelity**:
   - **Section-Wise Exams** (`paperMode: 'section_wise'`): RRB NTPC (CBT-1 & CBT-2), RRB Group D, SSC CGL, SSC CHSL, SSC GD, SSC MTS, Bihar Police, IIT-JEE (Main & Advanced), NEET UG, CLAT UG — MUST render clickable section tabs matching official subject distribution.
   - **Mixed Exams** (`paperMode: 'mixed'`): RRB ALP CBT-1 (`75 Qs`), UPSC CSE Prelims (`100 Qs`), BPSC Prelims (`150 Qs`) — MUST render as a single unified mixed question stream without artificial section tabs.
9. **Mock Test Smart Ordering**: Newly added unattempted mock tests MUST always appear at the **top** (newest-first). Once completed/submitted by the student, the mock moves neatly down into its sequential numbered series (`Mock Test 1`, `Mock Test 2`, `Mock Test 3`...), with a manual sort toggle (`Smart: New Top` | `Newest First` | `Series 1→N`).
10. **APK Scope**: Build **Android `.apk` ONLY** via GitHub Actions (no Windows/PC Electron/EXE software). Keep Android permissions strictly minimal (`INTERNET` + `ACCESS_NETWORK_STATE` only), `targetSdkVersion 35`, and v2/v3 release signing to minimize Google Play Protect friction.
11. **Protected Directory**: Never modify `/navai_browser_prompts/*` unless explicitly asked.

---

## Part 2 — Mandatory Problem-Solving & Verification Protocol

Whenever the user reports problems or requests upgrades:
1. **Count Every Problem Explicitly**: List and number every single distinct issue/request from the user message before planning or coding.
2. **Multi-Source Web Verification (4–5 Sources)**: Research technical standards, official exam patterns, Android/Play Protect practices, and responsive viewport fixes across multiple independent web sources to pick the best, zero-cost, implementable solution.
3. **Detailed Execution Checklist (10–15 Steps)**: Build a thorough 10–15 step checklist (never a shallow 4–5 item list).
4. **Step-by-Step Practical Verification**: After implementing features, verify with automated unit tests (`node:test`), TypeScript lint (`tsc --noEmit`), production build (`compile_applet`), AND real headless Chromium live inspection across Desktop (`1440×900`), Android Chrome Desktop Mode (`980×900`), and Mobile (`390×844`) inside Canvas—fixing any defects immediately before final sign-off.
5. **Cross-Verify Performance & Stability**: Ensure zero lag, zero buffering regressions, zero console/runtime errors, and full offline resilience.

---

## Part 3 — Historical Mistakes Log & Repeat Counter

| # | Mistake | Repeat Count | Root Cause | Permanent Prevention Rule |
|---|---|---|---|---|
| 1 | Visible literal code syntax (`const portal = initCore(...)`, `MOD::`) rendered on public UI cards | **×1** | Used pseudo-code blocks instead of pure visual components | Never render literal code syntax or `MOD::`/`SYS::` prefixes on public UI; use clean SVG/CSS motion visuals or editorial cards. |
| 2 | Over-zoomed Mobile View & broken Android Chrome Desktop Mode (`980px` stayed in mobile layout) | **×2** | Root mobile font-size/padding stayed too large (`16px` default + big paddings) AND desktop grids gated behind Tailwind `lg:` (`1024px`) missed Android Chrome's `980px` Desktop Mode | Keep mobile scale matched to Current Affairs compact density (`14px` mobile root + compact card padding) and trigger desktop multi-column layouts at `960px` (`desk:`/`md:` alignment). |
| 3 | Uneven right-side button widths/labels in Job Detail Official Direct Links | **×1** | Varied button labels instead of uniform fixed-width hyperlinks | Always render active Official Direct Links as equal fixed-width, right-aligned real `<a>` links labeled `"Click Here"`. |
| 4 | Stale Dashboard Category Freshness & Auto-Publish items trapped in Draft Queue | **×1** | Freshness ignored `sarkari_yojana`/`answer_key`/`subjectStudyItems`; URL check skipped `directLinks[]`/`syllabusUrl` | Aggregate freshness across all content stores and unify every upsert path through `resolvePublishingStatus` + URL hydration. |
| 5 | Mobile visual overlap & hidden SVG artwork | **×1** | Hid SVG on mobile (`hidden sm:flex`) and placed freshness pill over bottom-right CTA | Render compact SVGs on mobile, keep freshness pill bottom-left, and verify live mobile screenshots. |
| 6 | Cross-module property mismatches (`getJobSourceCategoryTag` object in JSX, `<MicroDateCaption />` inside `line-clamp-2`, `job.location` instead of `job.state`) | **×2** | Assumed property names without running `tsc --noEmit` (`lint_applet`) early | Always verify shared types before editing, keep `<MicroDateCaption />` outside `line-clamp-2`, and always run `lint_applet` (`tsc --noEmit`). |
| 7 | RRB NTPC classified as `mixed` instead of `section_wise` in PYQ blueprints & MCP rules | **×1** | Grouped `RRB NTPC` with `RRB ALP` in `shared/pyqRules.ts` and `examSubjectsTools.ts` | Verify every exam pattern against official TCS iON/NTA/Consortium sources (`RRB NTPC` = `section_wise`, `RRB Group D` = `section_wise`, `RRB ALP` = `mixed`) and enforce server-side blueprint locking. |
| 8 | Newly added Mock Tests appeared at the bottom of exam folders | **×1** | Sorted strictly by `mockNumber ASC` + `createdAt ASC` without checking student attempt history | Default to Smart Ordering: unattempted/new mocks at top (`createdAt DESC`), submitted mocks auto-aligned below in sequential series (`mockNumber ASC`), plus manual sort toggle. |
| 9 | Empty `New Recruitment` boxes across all 4 job sectors, optional job cover photo loophole, 10-day/expired `Last Date Soon` tag leak, small AI Hub popup modals instead of full routed pages, and missing starter PYQ mocks for IIT-JEE/NEET/CLAT | **×1** | Filtered `new_recruitment` strictly by `j.type === 'new_recruitment'` instead of active openings; allowed optional `imageUrl` on jobs; used 10-day window without stripping expired urgent tags; built AI Hub guides inside `fixed inset-0` modals | Always populate `New Recruitment` via `isNewRecruitmentBoxJob`, enforce `evaluateJobBoxState` (3-day countdown, stage demotion, zero deletion, zero stale urgent tags), hard-require cover photos & Upcoming Source Proof in MCP, render AI Hub guides as full routed pages with clickable breadcrumbs (0 modals), and seed verified starter PYQ mocks whenever adding a new exam board. |
| 10 | Android APK offline blank-screen risk (`assets/www/` root `/assets/*` 404), GitHub Actions Node 20 vs Vite 8 + `cache: 'npm'` fragility, missing Android 15 edge-to-edge insets/Adaptive Icons, Home Dashboard `"New भर्तियाँ 0"` + expired top jobs, and persisted offline form stuck in `Upcoming Recruitment` | **×1** | Mounted `AssetsPathHandler` at `/assets/` instead of a root `"/"` SPA `assets/www/` handler; left `node-version: '20'` & `cache: 'npm'` with Vite 8; omitted `WindowInsetsCompat` for `targetSdk 35` & `mipmap-anydpi`; `/api/public/home` still filtered `type === 'new_recruitment'`; seed edit did not migrate persisted record | Always map Android offline Vite bundles via root `"/"` `SpaAssetsPathHandler` (`assets/www/`), pin GitHub Actions to Node 22 with resilient `npm ci || npm install`, apply `WindowInsetsCompat` systemBars padding + `mipmap-anydpi` icons, route `/api/public/home` through `isNewRecruitmentBoxJob` + `sortJobsForBox`, and add non-destructive startup self-heal in `dataStore.ts` whenever re-categorizing seeded records. |
| 11 | Mobile not full-screen in Android APK (dark navy letterboxing above header & below bottom nav) + inverted status/navigation bar colors in light vs. dark modes | **×1** | Padded `rootContainer` with `WindowInsetsCompat` system bars height over hardcoded `#00122E` background; had static `#00122E` status/nav bar colors without two-way theme awareness | Set `WindowCompat.setDecorFitsSystemWindows(false)` with transparent system bars, keep `rootContainer` at 0 padding (100% full screen), forward insets to CSS `--safe-area-top/bottom`, and wire two-way `AndroidBridge.onThemeChanged` + `meta[name=theme-color]` to dynamically toggle dark/light system bar icons and background colors. |
| 12 | Redundant Print/Download buttons on daily Current Affairs list cards, MicroDate clutter on Sector Home overview boxes, and Android WebView silent failures on `window.print()` / file downloads | **×1** | Rendered download/print buttons on high-level list feeds instead of preview pages; left MicroDate timestamps under overview box items; Android WebView lacks native print/download handlers by default | Show Print/Download buttons ONLY where full content is previewed (Current Affairs Date page, Job Detail, Exam Download views); keep Sector Home overview cards uncluttered with titles + live tags only; route Android printing to `PrintManager` and downloads to `DownloadManager` via `AndroidBridge`; cap visited job storage to 100 items (~2KB); enforce server-side 2026/2027 recency guard. |


