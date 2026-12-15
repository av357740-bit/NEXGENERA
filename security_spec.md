# Firestore Security Specification — NEXGEN ERA AI CYBER

## Data Invariants
1. Public visitors NEVER query Firestore directly — all public reads are served from the Express server's in-memory LRU + Disk Snapshot Cache.
2. Only the verified Owner (`email == 'ahmadara25062001@gmail.com' && email_verified == true`, or a verified document in `/admins/{uid}`) may read or write `/portal_backups/{backupId}` and `/portal_telemetry/{telemetryId}`.
3. All document IDs MUST match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
4. Every write MUST satisfy strict key allowlists (`hasAll` + `hasOnly`), string `.size()` bounds, regex pattern guards, immutable `ownerUid`/`createdAt`, and server `request.time` timestamp integrity.
5. Unmatched paths fall through to the global deny-all catch-all `match /{document=**} { allow read, write: if false; }`.

## Dirty Dozen Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. Unauthenticated read on `/portal_backups/latest` -> DENIED.
2. Unauthenticated list on `/portal_backups` -> DENIED.
3. Non-owner authenticated user attempting read/write on `/portal_backups/latest` -> DENIED.
4. Spoofed owner email with `email_verified: false` -> DENIED.
5. Self-assigned admin write to `/admins/{attackerUid}` with `role: "owner"` -> DENIED.
6. Shadow field injection (`isAdmin: true` or `extraField: "x"`) on `/portal_backups/latest` -> DENIED.
7. ID poisoning with 500-char or invalid character document ID (`/portal_backups/../../evil`) -> DENIED.
8. Identity spoofing (`ownerUid` != `request.auth.uid`) -> DENIED.
9. Invalid SHA-1 digest (`payloadSha1: "not-a-sha1"`) -> DENIED.
10. Client-forged `createdAt` or `updatedAt` timestamp != `request.time` -> DENIED.
11. Mutating immutable `ownerUid` or `createdAt` during update -> DENIED.
12. Accessing non-existent/unlisted collections (`/api_keys/1`, `/audit_logs/1`, `/secrets/1`) -> DENIED by global catch-all.
