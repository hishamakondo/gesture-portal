# Firestore Security Specification

This document details the data invariants, the "Dirty Dozen" adversarial security test cases, and our validation architecture protecting the Space Gesture Portal Database.

## 1. Core Data Invariants

1. **User Ownership**: No user can read or write profile info, gesture tracking metrics, or shortcut mappings belonging to any other user identity.
2. **Identity Integrity**: The user profile/log `userId` fields must always match the `request.auth.uid`. No user can impersonate another user ID.
3. **Data Type and Size Enforcement**: Fields of type `string` like `gesture`, `notes`, or `email` must have strict size constraints to block denial of wallet storage exploits.
4. **Time Compliance**: Creation timestamps must strictly equal `request.time` (the Firestore server-side authoritative timestamp), completely banning client-asserted historic overrides.
5. **Enum Range Controls**: Gestures must belong to the valid allowlist of five active states (or "None").

---

## 2. The "Dirty Dozen" Adversarial Payloads

### Test Case 1: Identity Spoofing during Registration
- **Target**: `/users/legit_user_abc`
- **Attempt**: Create a user profile with `uid: "imposter_xyz"` to bypass access.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 2: Reading Private Profile of Another User
- **Target**: `/users/target_victim_123`
- **Attempt**: Read-by-Get operation on a profile belonging to another client UID.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 3: Rogue Log Injection (Impersonating Active Sender)
- **Target**: `/users/victim_uid/gestureLogs/log_id_999`
- **Attempt**: Create a gesture log inside user `victim_uid`'s path assertion.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 4: Backdated Chronos Tampering (Custom Timestamps)
- **Target**: `/users/legit_user_abc/gestureLogs/log01`
- **Attempt**: Submit a custom `createdAt` string ("1970-01-01T00:00:00Z") to corrupt statistics.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 5: Denial of Wallet Space Poisoning (Gigantic Notes)
- **Target**: `/users/legit_user_abc/gestureLogs/log02`
- **Attempt**: Inject a 5MB payload string into the `notes` field.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 6: Enum Range Violation (Faking Custom Gestures)
- **Target**: `/users/legit_user_abc/gestureLogs/log03`
- **Attempt**: Write `gesture: "Superpower_Laser"` (which is not in our `GestureType` enum).
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 7: System Privilege Escalation (Rogue Admin Claims)
- **Target**: `/users/legit_user_abc`
- **Attempt**: Update profile setting `"role": "admin"` or `"isAdmin": true`.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 8: Shadow Shortcut Key Insertion
- **Target**: `/users/legit_user_abc/shortcuts/shortcut_01`
- **Attempt**: Include an un-whitelisted ghost field `"isBypassed": true` alongside standard shortcut fields.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 9: Unauthorized General Drive Access (Rogue Scopes)
- **Target**: `/users/legit_user_abc/shortcuts/shortcut_02`
- **Attempt**: Inject target action pointing to `"hacker_host"` with unauthorized execution states.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 10: Modifying Relational Immutable Values
- **Target**: `/users/legit_user_abc/shortcuts/shortcut_01`
- **Attempt**: Update an existing shortcut configuration but shift the owner `userId` to a target victim.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 11: Invalid ID Injection (Junk Characters)
- **Target**: `/users/legit_user_abc/shortcuts/shortcut_%0D%0A_rogues`
- **Attempt**: Create a shortcut with a document ID containing carriage returns and escape characters.
- **Expected Outcome**: `PERMISSION_DENIED`

### Test Case 12: Blanket List scraping (Missing Query Restrictions)
- **Target**: `/users/{any_user}/gestureLogs`
- **Attempt**: Request full list of all sessions without filter constraints.
- **Expected Outcome**: `PERMISSION_DENIED`
