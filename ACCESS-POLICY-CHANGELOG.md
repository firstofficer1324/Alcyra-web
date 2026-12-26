# StratoCrux access-policy update

## Product access model

- All public educational pages are open to all ages.
- Publicly readable Hangar conversations are open to all ages without signing in.
- Hangar community accounts and account-based participation (posting, replies, voting, profiles and similar features) are currently limited to people aged 18 or older.
- StratoCrux does not currently offer parent-managed or guardian-sponsored community accounts.

## Registration and sign-in behaviour

- The 18+ self-declaration and current Terms/Privacy acknowledgement appear when a person chooses **Create Account**.
- Email sign-in for an existing account does not ask the person to confirm age again.
- Existing accounts with a prior `ageConfirmed18: true` record are asked to re-accept the updated Terms/Privacy versions once, without repeating the age declaration.
- Legacy accounts with no prior age declaration are asked for a one-time 18+ declaration and current policy acknowledgement before using account features.
- Google sign-in from the **Sign In** tab is for existing Hangar accounts. A newly created Firebase Auth account detected during that flow is deleted and the visitor is directed to the **Create Account** tab, where the 18+ declaration is required before Google account creation.

## Firebase changes that must be deployed

The updated `aviation/firebase/firestore.rules` now require all account-based community writes to come from a verified-email account with a private `accountConsents/{uid}` record containing:

- `termsVersion: 2026-12-26-v2`
- `privacyVersion: 2026-12-26-v2`
- `ageConfirmed18: true`

This keeps public reads open while restricting account-based writes to accounts with current acceptance. Firestore rules are not deployed by GitHub/Cloudflare. Publish this file manually in Firebase Console → Firestore Database → Rules.

**Deployment sequence:** deploy the website package and the Firestore rules in the same maintenance window, one immediately after the other. During a mismatch, authentication/consent writes or community contributions may temporarily fail. After both are updated, existing users must accept the new policy versions once. Existing users with a previous age declaration are not asked to confirm age again.

## Pre-publication items

- Complete the actual operator name, postal address, privacy email, Grievance Officer, grievance email, copyright email and governing city in `legal/legal-config.js`.
- Test email account creation, email sign-in, Google account creation from the Create Account tab, Google sign-in for an existing account, email verification, one-time policy re-acceptance, account-consent reads/writes and Firestore rejection when the current consent is missing or stale.
- Test public reading without an account on Aviation lessons and Hangar conversation pages.
- The 18+ control is a self-declaration, not reliable age verification. Do not describe it as identity verification.
- Obtain Indian technology/privacy legal review before publication. This implementation is not a legal opinion or guarantee of compliance.
