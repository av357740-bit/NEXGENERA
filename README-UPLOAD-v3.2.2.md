# v3.2.2 — बदली हुई फ़ाइलें (अपलोड गाइड)

इस ज़िप में सिर्फ़ **वही 22 फ़ाइलें** हैं जो v3.2.0 से v3.2.2 के बीच बदलीं या नई जुड़ीं।
फ़ोल्डर का ढाँचा रेपो जैसा ही है, इसलिए सीधे ड्रैग-ड्रॉप से काम हो जाएगा।

## बदली / नई फ़ाइलें

1. `.github/workflows/build-android-apk.yml`
2. `android/app/build.gradle`
3. `android/app/src/main/java/com/nexgenera/aicyber/MainActivity.java`
4. `android/app/src/main/res/values/styles.xml`
5. `index.html`
6. `src/index.css`
7. `src/context/AppContext.tsx`
8. `src/layouts/PublicLayout.tsx`
9. `src/pages/CurrentAffairsPage.tsx`
10. `src/pages/CurrentAffairsDatePage.tsx`
11. `src/pages/JobsPage.tsx`
12. `src/lib/printHtml.ts`
13. `server/mcp/tools/jobsTools.ts`
14. `shared/version.ts`
15. `shared/v26Rules.test.ts`
16. `ANDROID_APK_GITHUB_GUIDE.md`
17. `MEMORY_AND_MISTAKES.md`
18. `MISTAKES_LOG.md`
19. `AI_AGENT_MASTER_MEMORY.md` (नई)
20. `AI_SCHEDULES_PLAYBOOK_v32.md` (नई)
21. `bun.lock`
22. `public/assets/aistudio/IMG_20261215_213400_43b9156b.jpg` (नई)

## ज़रूरी बातें

- **URL ठीक कर दिया गया है:** AI Studio ने `build.gradle` और workflow में पुराना डेड URL
  (`ais-pre-...run.app`) वापस डाल दिया था; मैंने दोनों में `https://nexgenera.ai.studio` कर दिया है।
- **`data/` वाली तीन JSON फ़ाइलें जान-बूझकर नहीं भेजीं** (v1_portal_store.json,
  v1_quota_state.json, v1_write_hashes.json) — वे AI Studio के टेस्ट डेटा हैं, लाइव डेटा
  बिगड़ने का खतरा था।
- **रेपो से `android/app/src/main/res/values-night/styles.xml` हटा दें** — नया डिज़ाइन
  transparent system bars वाला है, पुरानी night फ़ाइल उसे बिगाड़ देगी।
  हटाने का लिंक: https://github.com/av357740-bit/NEXGENERA/tree/main/android/app/src/main/res/values-night

## अपलोड कैसे करें

1. ज़िप extract करें।
2. https://github.com/av357740-bit/NEXGENERA/upload/main खोलें।
3. extract किए फ़ोल्डर की सारी चीज़ें (`.github`, `android`, `src`, `server`, `shared`,
   `public`, `index.html`, `bun.lock`, `.md` फ़ाइलें) एक साथ ड्रैग करके डालें।
4. नीचे **Commit changes** दबाएँ।

## फिर बिल्ड

https://github.com/av357740-bit/NEXGENERA/actions/workflows/build-android-apk.yml → **Run workflow**

नई APK v3.2.2 मिलेगी (versionCode 3220)।
