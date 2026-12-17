# Mistakes Log (गलती लिस्ट — Read Before Every Change)

1. **Visible Code Box on UI (`CyberSchematicVisual.tsx`)**
   - **Mistake**: Rendered literal TypeScript code (`const portal = initCore(...)`, `MOD::...`) on public Dashboard, Exam Prep Hub, and Subject cards when user asked for lightweight coded visuals instead of stock photos.
   - **Fix**: Never show literal code syntax on public UI. Always craft pure-code animated SVG + CSS/React motion-story visuals that display real portal/subject highlights cleanly.

2. **Over-Zoomed Mobile Layout (`HomePage.tsx`, `JobsPage.tsx`, `JobDetailPage.tsx`)**
   - **Mistake**: Large mobile headings/paddings/tables caused Dashboard, Jobs Hub, and Job Detail pages to appear overly zoomed-in on mobile compared to the crisp Current Affairs card scale.
   - **Fix**: Keep mobile typography, card padding, and table cell padding compact and balanced while preserving spacious desktop layout and offline/PWA + Android compatibility.

3. **Uneven Direct Link Buttons (`JobDetailPage.tsx`)**
   - **Mistake**: Right-side buttons in "Important Official Direct Links" had varying labels and widths.
   - **Fix**: Every active official link button on the right must have equal fixed width, right-aligned placement, real hyperlink, and display ONLY `"Click Here"`.

4. **Stale Dashboard Category Freshness (`dataStore.ts`)**
   - **Mistake**: "सरकारी योजनाएँ" freshness only checked `dynamicEntries` and ignored `sarkari_yojana`/`scholarship` jobs; Results ignored `answer_key`/`apprenticeship_result`; Exam Prep & CA ignored `subjectStudyItems`/`caMockTests`.
   - **Fix**: Aggregate freshness across all matching content stores and ensure AI schedules explicitly cover Admit Cards, Results, and Sarkari Yojana.

5. **Auto-Publish Items Trapped in Draft Queue (`dataStore.ts`, `OwnerPortal.tsx`)**
   - **Mistake**: `hasVerifiedUrl` ignored `directLinks[]`/`syllabusUrl` and duplicate fallbacks; `upsertCaCompilation`/`upsertCaMockTest`/`upsertSubjectStudyItem` bypassed `determineStatus`; Owner Portal lacked 1-click "Approve All".
   - **Fix**: Unified all upsert paths through `resolvePublishingStatus` + duplicate/directLinks URL hydration, reinforced MCP runtime rules for Admit/Result/Yojana, and added 1-click "Approve All".

6. **Mobile Visual & Overlap Gaps (`CyberSchematicVisual.tsx`, `LiveFloatingBanner.tsx`, `JobDetailPage.tsx`)**
   - **Mistake**: Animated SVG artwork was hidden on mobile (`hidden sm:flex`), floating freshness badge overlapped bottom-right `"Click Here"` button on mobile, and JobDetail sections 5–15 still used desktop `p-5`/`px-5` padding on phones.
   - **Fix**: Rendered compact animated SVGs on mobile too, moved mobile freshness badge to bottom-left, and compacted all remaining JobDetail sections for uniform mobile scale.

7. **Cross-Module Contract & `line-clamp` Nesting (`JobsPage.tsx`, `AiHubPage.tsx`, `dataStore.ts`) [Repeat: ×2]**
   - **Mistake**: Rendered `getJobSourceCategoryTag(job)` object directly in JSX, nested `<MicroDateCaption />` inside `line-clamp-2`, used `job.location` instead of `job.state`, and mismatched `stats` property names.
   - **Fix**: Always verify shared types first, keep `<MicroDateCaption />` outside `line-clamp-2`, use `cache.invalidateBucket(...)`, and always run `lint_applet` (`tsc --noEmit`).

8. **RRB NTPC Marked Mixed Instead of Section-Wise & New Mock Tests Placed at Bottom (`shared/pyqRules.ts`, `MockTestsFolderHub.tsx`) [Repeat: ×1]**
   - **Mistake**: Classified `RRB NTPC CBT-1` as `mixed` instead of `section_wise`, and sorted folder mocks ascending so new mocks appeared at the bottom.
   - **Fix**: Strictly enforce official `paperMode` (`RRB NTPC` = `section_wise`, `RRB Group D` = `section_wise`, `RRB ALP` = `mixed`, `IIT-JEE`/`NEET`/`CLAT` = `section_wise`) on server & MCP tools, and default Mock Hub to Smart Order (Unattempted New at top -> Attempted numbered series 1..N below).

9. **Empty `New Recruitment` Cards, Optional Job Cover Photo, Expired Last-Day Tag Leak & Small AI Hub Popups (`jobCategories.ts`, `jobsTools.ts`, `AiHubPage.tsx`, `seedExamPrepAndSectors.ts`) [Repeat: ×1]**
   - **Mistake**: `New Recruitment` box looked strictly for `type === 'new_recruitment'` (staying empty), job MCP allowed publishing without `imageUrl`, `Last Date Soon` used 10 days and kept stale `"अंतिम दिन"` badges on expired forms, AI Hub opened guides in small modals instead of full pages, and IIT-JEE/NEET/CLAT boards had 0 starter PYQ mocks.
   - **Fix**: Wired `evaluateJobBoxState` + `sortJobsForBox` (active openings in `New Recruitment`, strict 3-day `Last Date Soon`, non-destructive stage demotion & completion archive), hard-enforced cover photo + Upcoming Source Proof in MCP, converted AI Hub guides/lessons/playbooks to full routed pages with clickable breadcrumbs, and seeded verified PYQ starter mocks for IIT-JEE, NEET UG, and CLAT UG.

10. **Android Offline SPA White Screen, GitHub Actions Node 20/Lockfile Fragility, Android 15 Insets & Home Dashboard `New भर्तियाँ 0` (`MainActivity.java`, `build-android-apk.yml`, `publicRoutes.ts`, `dataStore.ts`) [Repeat: ×1]**
    - **Mistake**: `WebViewAssetLoader` mounted `/assets/` broke Vite's root `/assets/*.js` inside `assets/www/`, GitHub Actions used Node 20 + `cache: 'npm'` with Vite 8, `targetSdk 35` lacked edge-to-edge `WindowInsets` & Adaptive Icons, `/api/public/home` still filtered `newRecruitments` by `type === 'new_recruitment'` showing `0`, and persisted offline cantonment form stayed in `Upcoming Recruitment`.
    - **Fix**: Added root `"/"` `SpaAssetsPathHandler` (`assets/www/`), `WindowInsetsCompat` padding, `onReceivedHttpError` fallback & Adaptive Icons (`mipmap-anydpi` + `mipmap-anydpi-v26`); upgraded GitHub workflow to Node 22 + resilient `npm ci || npm install` + live default `PORTAL_URL`; routed `/api/public/home` through `isNewRecruitmentBoxJob` + `sortJobsForBox`; added non-destructive startup self-heal in `dataStore.ts`.

12. **Redundant Print/Download Buttons on List Feeds, MicroDate Clutter on Sector Home Boxes & Android Print/Download Silent Fails (`CurrentAffairsPage.tsx`, `JobsPage.tsx`, `MainActivity.java`, `printHtml.ts`, `jobsTools.ts`) [Repeat: ×1]**
    - **Mistake**: Rendered 3 download and print buttons on daily Current Affairs list cards causing clutter; rendered micro-date timestamps under overview box items on sector home tabs; Android WebView lacked native `window.print()` and file download listeners; and agents lacked server guards against closed 2024/2025 recruitments.
    - **Fix**: Removed download/print buttons from high-level date list cards and added 1-click Print A4 to preview page (`CurrentAffairsDatePage.tsx`); removed MicroDate captions from sector overview cards keeping them clean with titles and live tags; integrated Android `PrintManager` and `DownloadManager` via `AndroidBridge`; capped visited jobs storage to 100 items (~2KB); enforced 2026/2027 recency guard in `jobsTools.ts`; and authored `/AI_AGENT_MASTER_MEMORY.md` and `/AI_SCHEDULES_PLAYBOOK_v32.md` with 15 complete schedules mapped to real team members across the entire portal (excluding Videos).

> **Full Unified Permanent Memory, Standing Rules & 10–15 Step Research Protocol**: See `/MEMORY_AND_MISTAKES.md` (read FIRST before every task).
