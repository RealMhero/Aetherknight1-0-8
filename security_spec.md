# Aetherknight Firestore Security Specification

## 1. Security Architecture & Access Model
- **Authentication:** Firebase Authentication (Google Sign-In & Email/Password).
- **Ownership Scope:** Every player-owned document lives strictly under the authenticated user's `uid` (`/users/{userId}`, `/users/{userId}/characters/{slotId}`, and legacy `/playerSaves/{userId}`).
- **Admin Privilege:** Only verified administrator accounts (`isAdmin()`) may write `/worldMaps/{mapId}` or manage `/admins/{adminId}`.

## 2. Structural Invariants
1. **Default Deny:** Unmatched paths return `false` for all operations.
2. **Maximum 4 Character Slots per Account (UID):**
   - Character slot documents live at `/users/{userId}/characters/{slotId}`.
   - Document ID `{slotId}` is constrained by rule to `slotId in ['slot_1', 'slot_2', 'slot_3', 'slot_4']`.
   - It is structurally impossible to create a 5th character document under any UID.
3. **Immutable Identity & Class Fields:**
   - On character update, `userId`, `slotId`, `characterClass`, and `createdAt` cannot be modified.
4. **Validated Character Schema:**
   - `characterClass in ['knight', 'elf', 'mage']`.
   - `displayName` must be a non-empty string with length `1..48`.
   - `learnedSkills` must be a list of `<= 64` entries.
   - `claimedLevelRewards` must be a list of `<= 32` entries.
   - Numeric progression stats (`level`, `exp`, `gold`, `playerHp`, item counts) are bounded to safe non-negative integers.
5. **Server Timestamp Enforcement:**
   - `createdAt == request.time` on document creation.
   - `updatedAt == request.time` on creation and every update.
6. **Global Unique Character Name Registry (`/characterNames/{nameKey}`):**
   - Keys are normalized lowercase UTF-8 hex IDs (`^n_[0-9a-f]+$`).
   - `list` is denied (`false`); authenticated users may only `get` by exact `nameKey`, `create` once with `ownerUid == request.auth.uid` inside a transaction, `update` only their own existing lock (`ownerUid == request.auth.uid`, preserving immutable `ownerUid`/`createdAt`), and `delete` only their own lock (`ownerUid == request.auth.uid` or admin).

## 3. Dirty Dozen Threat Matrix
| ID | Threat / Abuse Vector | Expected Enforcement |
|----|----------------------|----------------------|
| T1 | Unauthenticated user reads/writes `/users/{uid}/characters/{slotId}` | Denied (`request.auth == null`) |
| T2 | User A attempts to read, create, update, or delete User B's character slot | Denied (`request.auth.uid != userId`) |
| T3 | User attempts to create a 5th character slot (`slot_5` or arbitrary ID) | Denied (`!(slotId in ['slot_1', 'slot_2', 'slot_3', 'slot_4'])`) |
| T4 | User submits invalid `characterClass` (e.g. `'rogue'` or `123`) | Denied (`!(characterClass in ['knight', 'elf', 'mage'])`) |
| T5 | User submits empty or >48-char `displayName` | Denied (`displayName.size() < 1 || displayName.size() > 48`) |
| T6 | User tampers with `userId`, `slotId`, or `characterClass` on `update` | Denied (immutable check) |
| T7 | User spoofs `createdAt` or `updatedAt` with client timestamp instead of `request.time` | Denied (`== request.time` check) |
| T8 | User submits oversized `learnedSkills` (>64) or negative/overflow `gold`/`level` | Denied (bounds check) |
| T9 | Non-admin user attempts to create/update/delete `/worldMaps/{mapId}` | Denied (`!isAdmin()`) |
| T10 | Unverified admin attempts to write `/worldMaps/{mapId}` | Denied (`!request.auth.token.email_verified`) |
| T11 | Non-admin attempts to elevate privilege by writing `/admins/{uid}` | Denied |
| T12 | User probes unmatched/arbitrary collection path | Denied by fallback catch-all |
| T13 | User attempts to overwrite or list `/characterNames/{nameKey}` owned by another user | Denied (`ownerUid != request.auth.uid`, `list: false`) |
