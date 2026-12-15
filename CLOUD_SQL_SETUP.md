# Cloud SQL Setup — aapke liye (main ye nahi kar sakta)

Ye file sirf un steps ke liye hai jo aapke Google account / AI Studio se hone hain. Code unke liye pehle se taiyaar hai.

## 1. Cloud SQL instance banao (Option A — Starter Tier)

1. Google AI Studio kholiye → apna project → **Settings / Cloud** section.
2. **Cloud SQL (PostgreSQL)** par click karke instance provision kijiye.
   - Starter Tier mein ye **free** hai aur payment method nahi maangta.
   - Developer Edition milta hai: 0.5 vCPU, 2 GB RAM, 1 GB storage, scale-to-zero.
3. Instance ban jaane ke baad ye 4 values note kar lijiye:
   - `SQL_HOST` (instance ka host / socket path)
   - `SQL_USER`
   - `SQL_PASSWORD`
   - `SQL_DB_NAME`

## 2. Values ko app mein daaliye

`.env` file (ya AI Studio ke Secrets panel) mein:

```
SQL_HOST=...
SQL_USER=...
SQL_PASSWORD=...
SQL_DB_NAME=...
```

**Ye values mujhe kabhi na bhejiye.** Sirf apne panel mein rakhiye.

## 3. Code khud kya karta hai

- `src/db/index.ts` — `isCloudSqlConfigured()` in 4 values ko dekhta hai.
- Values mil gayi to data **PostgreSQL** mein permanent save hoga.
- Values nahi mili to app **JSON file fallback** par chalega (kuch bhi crash nahi hoga).
- `src/db/schema.ts` — tables: `users`, `portal_state`, `trash_items`, `ai_activity_summaries`, `ca_verbatim_html`.
- `src/db/repository.ts` — save/load/trash/purge functions.

## 4. Tables banana

Aapko manually kuch nahi banana padega — app pehli baar chalne par tables create kar deta hai (agar aapki copy mein `ensureSchema()` maujood hai). Agar aapke AI Studio build mein ye na chale to ek baar Drizzle se push kar lijiye:

```
npx drizzle-kit push
```

## 5. Backup — isliye zaroori hai

Cloud SQL **Developer Edition mein Google ka automatic backup/recovery nahi hota**. Isliye:

- Owner Portal → **Backup Export** se mahine mein ek baar JSON download kar lijiye.
- Wo JSON hi aapka asli safety net hai.

## 6. Starter Tier ki 2 seemayein (plan mein pehle se likhi hain)

- Ek account par **2 apps** tak Cloud SQL.
- Instance ka size badla nahi ja sakta (fixed config).
- Idle hone par instance pause ho jata hai — pehla request thoda slow hoga, ye normal hai.
