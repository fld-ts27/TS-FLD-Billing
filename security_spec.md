# TS-FLD Billing System — Firestore Security Specification

## Data Invariants
1. All Firestore collections are restricted to verified administrators (`isAdmin()`), where `isAdmin()` verifies `request.auth != null`, `request.auth.token.email_verified == true`, and either matches the designated central owner email (`fld.ts27@gmail.com`) or exists in `/admins/{request.auth.uid}`.
2. Every document ID path variable must satisfy `isValidId()` (`^[a-zA-Z0-9_-]+$`, max 128 chars).
3. Every collection enforces strict required and allowed keys (`hasAll` + `hasOnly`), string length bounds, numeric bounds, and enum validation via a standalone `isValid[Entity]()` blueprint helper on both `create` and `update`.
4. All `createdAt` / `updatedAt` timestamps must strictly equal `request.time`.
5. `activityLogs` records are immutable after creation (no client update or delete).
6. Raw receipt images and passwords are never stored in Firestore documents.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated read of `/transactions`**: Expected `PERMISSION_DENIED`.
2. **Unauthenticated write to `/members/MEM-999`**: Expected `PERMISSION_DENIED`.
3. **Email spoofing** (`email: "fld.ts27@gmail.com"`, `email_verified: false`): Expected `PERMISSION_DENIED`.
4. **Non-admin self-promotion** (`POST /admins/{uid}` by random signed-in user): Expected `PERMISSION_DENIED`.
5. **Shadow field injection** on `/members/MEM-001` with extra key `isAdmin: true`: Expected `PERMISSION_DENIED`.
6. **ID poisoning** on `/bills/{1500-char junk string}`: Expected `PERMISSION_DENIED`.
7. **Invalid enum status** on `/transactions/TXN-001` with `verificationStatus: "force_paid"`: Expected `PERMISSION_DENIED`.
8. **Negative amountPaid** (`amountPaid: -500`) on `/transactions/TXN-001`: Expected `PERMISSION_DENIED`.
9. **Client-forged timestamp** (`updatedAt` != `request.time`) on `/bills/BILL-001`: Expected `PERMISSION_DENIED`.
10. **Immutable log tampering** (`UPDATE /activityLogs/LOG-0001`): Expected `PERMISSION_DENIED`.
11. **Oversized remarks string** (`remarks` length > 400) on `/transactions/TXN-001`: Expected `PERMISSION_DENIED`.
12. **Blanket list scraping** (`LIST /transactions` by unverified or non-admin user): Expected `PERMISSION_DENIED`.
