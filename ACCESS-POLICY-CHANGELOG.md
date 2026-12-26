# StratoCrux access and legal-policy changelog

## Product access model

- All public educational pages are open to all ages.
- Publicly readable Hangar conversations are open to all ages without signing in.
- Hangar community accounts and account-based participation (posting, replies, voting, profiles and similar features) are currently limited to people aged 18 or older.
- StratoCrux does not currently offer parent-managed or guardian-sponsored community accounts.

## Registration and sign-in behaviour

- The 18+ self-declaration and current Terms/Privacy acknowledgement appear when a person chooses **Create Account**.
- Email sign-in for an existing account does not ask the person to confirm age again.
- Existing accounts with a prior `ageConfirmed18: true` record are asked to re-accept updated Terms/Privacy versions once, without repeating the age declaration.
- Legacy accounts with no prior age declaration are asked for a one-time 18+ declaration and current policy acknowledgement before using account features.
- Google sign-in from the **Sign In** tab is for existing Hangar accounts. A newly created Firebase Auth account detected during that flow is deleted and the visitor is directed to the **Create Account** tab, where the 18+ declaration is required before Google account creation.

## Firebase changes that must be deployed

The updated `aviation/firebase/firestore.rules` requires account-based community writes to come from a verified-email account with a private `accountConsents/{uid}` record containing:

- `termsVersion: 2026-12-26-v3`
- `privacyVersion: 2026-12-26-v3`
- `ageConfirmed18: true`

This keeps public reads open while restricting account-based writes to accounts with current acceptance. Firestore rules are not deployed by GitHub/Cloudflare. Publish this file manually in Firebase Console → Firestore Database → Rules.

**Deployment sequence:** deploy the website package and the Firestore rules in the same maintenance window, one immediately after the other. During a mismatch, authentication/consent writes or community contributions may temporarily fail. After both are updated, existing users must accept the new policy versions once. Existing users with a previous age declaration are not asked to confirm age again.

## Legal Centre contact configuration

- The only public-site contact setting is `contactEmail` in `legal/legal-config.js`.
- The same monitored inbox is used for the Reports & Grievance form and the necessary contact routes in the Privacy Policy and Terms.
- The public pages do not display founder name, operator name, postal address, governing city or a named Grievance Officer placeholder.
- FormSubmit must be activated and a test submission received before the form is presented as operational.
- The decision not to publish a name or address on the current pages is a presentation choice, not a finding that those details can never be legally required. Obtain legal advice on whether intermediary rules require publication of a designated Grievance Officer's name and contact details. A contact email alone may not satisfy that requirement.

## Pre-publication checks

- Add one monitored contact inbox in `legal/legal-config.js`, activate FormSubmit and test delivery.
- Test email account creation, email sign-in, Google account creation from the Create Account tab, Google sign-in for an existing account, email verification, one-time policy re-acceptance, account-consent reads/writes and Firestore rejection when current consent is missing or stale.
- Test public reading without an account on Aviation lessons and Hangar conversation pages.
- The 18+ control is a self-declaration, not reliable age verification. Do not describe it as identity verification.
- Obtain Indian technology/privacy legal review before publication. This implementation is not a legal opinion or guarantee of compliance.


## 26 December 2026 — Admin Console and privacy notice v1.4

Added Cloudflare Pages Function-based administrator tools, private website-form storage, admin audit logging and corresponding privacy disclosures. Hangar members will be asked to accept Privacy Notice version `2026-12-26-v5` on their next sign-in.
