# NextGenEra AI Cyber — Master Execution Checklist

**Document:** Detailed work checklist (plan se zyada detail)
**Base plan:** `implementation_plan.md` v2.0.0 (byte-identical to `implementation_plan_1.md`)
**Code base:** `nexgenera-ai.zip` (AI Studio export, React 19 + Express + Drizzle/PostgreSQL)
**Chosen option:** Option A — Cloud SQL (PostgreSQL), Starter Tier, no payment method
**Date:** 24 November 2026

---

## 0. Pehle ka Audit (kya pehle se bana hua mila)

Kaam shuru karne se pehle poora code padha. Plan ke kai hisse **pehle se hi code mein maujood** hain — inhe dobara banana galat hota, isliye inhe "verify + sudhaar" category mein rakha hai:

| Plan item | Code mein status | File |
| :--- | :--- | :--- |
| Cloud SQL / PostgreSQL data layer | Maujood (Drizzle + pg Pool + `isCloudSqlConfigured()`) | `src/db/index.ts`, `src/db/schema.ts`, `src/db/repository.ts` |
| 15-Day Trash table + restore/purge | Maujood | `src/db/schema.ts`, `server/routes/ownerRoutes.ts`, `server/services/dataStore.ts` |
| AI Activity Summary table | Maujood | `src/db/schema.ts`, `ownerRoutes.ts` |
| Backup Export / Import | Maujood | `server/routes/ownerRoutes.ts` |
| Anti-Reset Guard (SHA-1 zero-diff) | Maujood | `server/services/zeroDiffGuard.ts` |
| Duplicate Guard (jobs/CA/videos) | Maujood | `server/services/dedupService.ts` |
| Auto Roll-Up engine (Daily→2Y) | Maujood (shared library + MCP tool) | `shared/caRollup.ts`, `server/mcp/tools/currentAffairsTools.ts` |
| Verbatim user HTML storage + sanitize | Maujood | `shared/caRollup.ts`, `dataStore.ts` |
| Tokenized multi-word search engine | Maujood | `shared/searchEngine.ts` |
| Dashboard category freshness API | Maujood (`getDashboardCategoryFreshness`) | `dataStore.ts`, `publicRoutes.ts` |
| Strict photo rules in MCP tools | Maujood (imageUrl/imageAlt/imageEventYear/imageSourcePage + duplicate block) | `server/mcp/tools/currentAffairsTools.ts` |

**Iska matlab:** kaam ka bada hissa backend mein ho chuka hai. Asli gaps **UI layer** mein hain (nav labels, dashboard cards, duplicate strip, shortcuts, install button) — checklist neeche wahi target karta hai.

---

## 1. Phase-wise Detailed Checklist

Har item ke saath: **kya karna hai**, **kaun si file**, **kaise verify hoga**, **status**.

### Phase 1 — Permanent Cloud Persistence & Anti-Reset Guard

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 1.1 | Cloud SQL connection ko env variables se padhna (SQL_HOST/USER/PASSWORD/DB_NAME) — already maujood, sirf `.env.example` mein saaf naam/documentation | `.env.example` | File khol kar 4 variables dikhein | ✅ |
| 1.2 | Scale-to-zero ke liye retry: idle instance par pehla query fail ho to 2 baar retry + "connecting" state | `src/db/index.ts` | Code review + typecheck | ✅ |
| 1.3 | Cloud SQL na hone par JSON file fallback (app kabhi blank na dikhe) | `server/services/dataStore.ts` | Fallback branch maujood hai, verify | ✅ (already) |
| 1.4 | Anti-Reset Guard (seed defaults par reset block) | `zeroDiffGuard.ts` | Already | ✅ (already) |
| 1.5 | Backup Export / Safe Import | `ownerRoutes.ts` | Already | ✅ (already) |
| 1.6 | Cloud SQL setup steps README mein (aapke liye, kyunki provisioning main nahi kar sakta) | `CLOUD_SQL_SETUP.md` | Naya doc | ✅ |

### Phase 2 — 15-Day Trash & Last AI Activity Summary

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 2.1 | Trash table + expiresAt 15 din | `schema.ts` | Already | ✅ (already) |
| 2.2 | Restore exact location / permanent delete / auto-purge | `dataStore.ts`, `ownerRoutes.ts` | Already | ✅ (already) |
| 2.3 | Owner Portal mein Trash tab dikhe | `src/owner/OwnerPortal.tsx` | UI mein tab maujood | ✅ (already) |
| 2.4 | Last AI Activity Summary card (4–5 line, latest top, sirf owner) | `src/owner/OwnerPortal.tsx` | Owner route par hi load ho | ✅ (already) |

### Phase 3 — Roll-Up Engine & Guards

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 3.1 | Daily → Weekly → Monthly → 3M/6M/1Y/1.5Y/2Y compilation, continuous numbering 1..N | `shared/caRollup.ts` | Already | ✅ (already) |
| 3.2 | Chunked mock/quiz ranges (1–50, 1–100…) | `shared/caRollup.ts` (`buildChunkRanges`) | Already | ✅ (already) |
| 3.3 | Combined + month-wise split HTML download | `caRollup.ts` (`buildMonthSlices`) | Already | ✅ (already) |
| 3.4 | Zero-duplicate upsert (same date = merge, not 2 cards) | `dedupService.ts` | Already | ✅ (already) |
| 3.5 | Daily 15–20 cap, merged max 25 | `server/mcp/tools/currentAffairsTools.ts` | Already | ✅ (already) |
| 3.6 | Newest-first sorting har section mein | `dataStore.ts`, `publicRoutes.ts` | Already | ✅ (already) |

### Phase 4 — MCP AI Master Rules & Photo Enforcement

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 4.1 | Sarvam AI CA rules ka locked text MCP se serve ho | `shared/caRollup.ts` (`SARVAM_AI_CA_RULES`) | Already | ✅ (already) |
| 4.2 | `initialize` + `portal_whoami_and_rules` auto-onboarding | `mcpRouter.ts`, `portalTools.ts` | Already | ✅ (already) |
| 4.3 | Photo validator: imageUrl mandatory, duplicate URL block, missing-photo audit | `currentAffairsTools.ts` | Already | ✅ (already) |
| 4.4 | AI Activity Summary recorder tool | `portalTools.ts` | Already | ✅ (already) |
| 4.5 | **Naya:** Photo freshness guard — photo ka `imageEventYear` event year se match kare, warna warning | `currentAffairsTools.ts` | Naya validation | ✅ |

### Phase 5 — Navigation, Dashboard & Footer UI (asli gaps)

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 5.1 | `Home` → **`Dashboard`** (desktop top nav + mobile bottom nav) | `src/layouts/PublicLayout.tsx` | Label text check | ✅ |
| 5.2 | `Current Affairs` / `Affairs` → **`Subjects`** (desktop + mobile) | `PublicLayout.tsx` | Label text check | ✅ |
| 5.3 | Hindi mode mein bhi **saare main + sub tabs sirf English** | `PublicLayout.tsx`, `shared/currentAffairs.ts` | Hindi mode mein label check | ✅ |
| 5.4 | Dashboard ke 6 cards: ginti ki jagah **Last Updated** ("Updated 2h ago" / "24 Nov") | `src/pages/HomePage.tsx` | Card par text check | ✅ |
| 5.5 | Jobs page ka **duplicate tab strip hatana** | `src/pages/JobsPage.tsx` | Page par ek hi strip | ✅ |
| 5.6 | Footer **Install App** button: galat jagah Changelog na khule, asli install guide khule | `src/components/JobsHubBottomDirectory.tsx` | Click test | ✅ |
| 5.7 | Purane `/current-affairs` URL aur bookmarks chalti rahein | `App.tsx` routing | Redirect check | ✅ (already) |

### Phase 6 — Search Redesign & 20+ Keyboard Shortcuts

| # | Kaam | File | Verify | Status |
| :-: | :--- | :--- | :--- | :--- |
| 6.1 | Tokenized multi-word ranking + live suggestions | `shared/searchEngine.ts`, `GlobalSearchModal.tsx` | Already | ✅ (already) |
| 6.2 | **Naya:** `g d / g j / g s / g v`, `/`, `Ctrl+K`, `Esc`, `l`, `t`, `s`, `j/k`, `?` shortcuts | `src/hooks/useKeyboardShortcuts.ts` | Naya hook | ✅ |
| 6.3 | **Naya:** `?` par public Shortcuts Guide modal | `src/components/KeyboardShortcutsGuide.tsx` | Naya component | ✅ |
| 6.4 | Input/textarea mein typing par shortcuts band | hook ke andar guard | Code review | ✅ |
| 6.5 | Quiz shortcuts (1–4, n, p, m, f) | `CaMockTestRunner.tsx` | Code review | ✅ |

### Phase 7 — Speed Pass & Verification

| # | Kaam | Kaise | Status |
| :-: | :--- | :--- | :--- |
| 7.1 | TypeScript typecheck | `npx tsc --noEmit` | ✅ |
| 7.2 | Production build | `npm run build` | ✅ |
| 7.3 | Unit + MCP contract tests | `npm run test:unit`, `npm run test:mcp` | ⏳ |
| 7.4 | Desktop 1440px + Mobile 390px browser check | Aapke deploy par | ⏳ pending (mere paas aapka live URL nahi) |

---

## 2. Jo main nahi kar sakta (Pending — aap AI Studio / Google Console se karenge)

| # | Kaam | Kyun pending | Aap kya karenge |
| :-: | :--- | :--- | :--- |
| P1 | Cloud SQL instance provision karna | Aapke Google account ki 1-click permission chahiye | AI Studio se Cloud SQL jodkar connection string dena |
| P2 | Cloud Run deploy / re-deploy | Deploy aapke project mein hota hai | Naya zip AI Studio mein import karke deploy |
| P3 | `.env` secrets daalna | Main keys nahi le sakta | SQL_HOST/USER/PASSWORD/DB_NAME apne panel mein |
| P4 | Rozana CA agent ka scheduled run | Aapka scheduler, mera nahi | Prompt file waisi hi use karein |
| P5 | Har news ki 100% sahi latest photo guarantee | Photo search + verify rozana agent ka kaam hai | MCP validator + strict rule already lagaya |
| P6 | Starter Tier ki 2-app / fixed-config seema | Google ki limit | Plan ke hisaab se 2 apps ke andar rahein |

---

## 3. Delivery

1. Updated project zip (sirf badli hui files ke saath, baaki as-is)
2. `MASTER_CHECKLIST.md` (yahi file)
3. `CLOUD_SQL_SETUP.md` — aapke liye step-by-step
4. Aapka prompt file, neeche naya section: **"Kya kaam ho gaya / Kya pending hai"**
