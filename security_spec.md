# Security Specification — THE PBRU HERITAGE Wi-Fi

## 1. Data Invariants
1. **Default Deny**: Every unmatched Firestore path is denied (`read, write: if false`).
2. **Public Guest Read Scope**: Guests scanning the hotel QR code are unauthenticated and may read (`get` / `list`) `/wifiNetworks/{networkId}` documents containing non-PII Wi-Fi connection details (`ssid`, `username`, `password`, `sortOrder`).
3. **Verified Admin-Only Mutations**: Creating, updating, or deleting `/wifiNetworks/{networkId}` requires an authenticated Google user with `email_verified == true` who is either the bootstrapped hotel email (`pbruheritage@gmail.com`) or exists in `/admins/{uid}`.
4. **Immutable Audit & Strict Keys**: `createdAt` is immutable on update and must equal `request.time` on create. `updatedAt` must equal `request.time` on create and update. `updatedBy` must equal `request.auth.uid`. No shadow fields are permitted (`hasOnly`).
5. **String & ID Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` and length `<= 128`. Every string field has strict `.size()` bounds matching `firebase-blueprint.json`.
6. **Admin Isolation**: `/admins/{adminId}` is never publicly readable or enumerable. Only the owning UID (`get`) or an existing verified admin (`get`/`list`/`create`) can access it.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `create` on `/wifiNetworks/n1` with valid schema -> `PERMISSION_DENIED`.
2. Unauthenticated `update` on `/wifiNetworks/n1` changing `password` -> `PERMISSION_DENIED`.
3. Unauthenticated `delete` on `/wifiNetworks/n1` -> `PERMISSION_DENIED`.
4. Authenticated non-admin user `create` on `/wifiNetworks/n1` -> `PERMISSION_DENIED`.
5. Spoofed admin email (`pbruheritage@gmail.com`) with `email_verified: false` attempting `create` -> `PERMISSION_DENIED`.
6. Admin `create` with extra ghost field `{ isVerified: true }` (Shadow Update Test) -> `PERMISSION_DENIED`.
7. Admin `create` with `ssid` exceeding 64 characters (Resource Poisoning) -> `PERMISSION_DENIED`.
8. Admin `create` with empty `ssid: ""` -> `PERMISSION_DENIED`.
9. Admin `create` with invalid document ID containing spaces or length > 128 -> `PERMISSION_DENIED`.
10. Admin `update` modifying immutable `createdAt` -> `PERMISSION_DENIED`.
11. Admin `create` setting `updatedBy` to another user's UID (Identity Spoofing) -> `PERMISSION_DENIED`.
12. Non-admin `create` on `/admins/{ownUid}` to self-escalate privileges -> `PERMISSION_DENIED`.
