# StratoCrux legal centre: implementation notes

This release adds the site's legal pages and a first-pass account acceptance record. It is a compliance foundation, not a legal opinion or a guarantee that every law applies or is satisfied.

## Pages added

- `/legal/` — Legal Centre index
- `/legal/privacy.html` — Privacy Policy
- `/legal/terms.html` — Terms of Use
- `/legal/community-guidelines.html` — The Hangar Community Guidelines
- `/legal/disclaimers.html` — Aviation, educational and SQL/data disclaimers
- `/legal/grievance.html` — Grievance, reports, removal requests and legal-notice route

The global legal navigation is linked from every non-legal HTML page. Public educational pages and publicly readable Hangar conversations are open to all ages. Hangar community accounts and participation features are currently limited to adults aged 18+. The 18+ self-declaration is required at account creation (and only for legacy accounts that have no prior age attestation), not on every sign-in. Current Terms/Privacy acceptance is checked at sign-in; users are asked to re-accept only when the policy versions change. Acceptance is recorded in a private Firestore `accountConsents/{uid}` document. The version identifiers are checked in both `aviation/community/community.js` and `aviation/firebase/firestore.rules`; when either policy materially changes, update both version constants and the matching Firestore rule values so members are required to re-accept.

## Before the website can go live with these pages

1. Add and test one monitored legal/contact inbox in `legal/legal-config.js`. This is the only contact field exposed by the website configuration. The public policy pages do not ask for a founder name, operator name, postal address or governing city.
2. Obtain legal advice on whether the site's intermediary classification requires the name and contact details of a designated Grievance Officer. The website currently does not publish a name or assert that an email address alone satisfies that requirement.
3. Publish the updated `aviation/firebase/firestore.rules` in Firebase Console. The rules now require a verified email and a current private Terms/Privacy/18+ consent record for account-based community writes. Deploy the website and Firestore rules one after the other in a short maintenance window: during a mismatch, sign-in/consent writes or community contributions may temporarily fail. Firestore rules do not update automatically when files are committed to GitHub.
4. Test email sign-up, email sign-in without repeated age confirmation, Google sign-in, e-mail verification, existing-user policy re-acceptance without repeated age confirmation, legacy-account first-time age declaration, private consent record access, and rejection of account creation when the 18+ checkbox is not selected. Also verify Firestore rejects community writes when the consent record is missing or has stale policy versions. The UI stores a one-time 18+ self-declaration, but a front-end checkbox is not reliable age verification and is not a tamper-proof attestation by itself. This release does not support under-18 community accounts or parent/guardian-sponsored accounts.
5. Read `LEGAL-OPERATIONS-CHECKLIST.md` and resolve its items, especially the CERT-In log-location/retention risk, incident reporting, grievance deadlines, and the DPDP implementation date.
6. Have an Indian technology/privacy lawyer review the final operator identity, platform classification, grievance workflow, privacy notice, Terms and enforcement procedures before public launch.

## Important current-product facts reflected in the policies

- The Hangar profiles, conversations, replies, polls and votes are publicly readable. Public profiles show a member's display name, self-described role and optional biography.
- Private reports and private account-acceptance records are stored in Firestore.
- Email/password and Google authentication use Firebase Authentication; App Check uses reCAPTCHA Enterprise.
- The SQL Lab executes queries in a browser worker against sample datasets, with PGlite/CodeMirror delivered from third-party CDNs.
- Theme preference is stored in browser storage. Google Fonts, Cloudflare Pages/network services and CDNs are used.
- The source reviewed for this release contained no payment checkout, newsletter signup, first-party analytics product, ad pixel, or user image/file upload feature.

If any of these features or providers changes, update the Privacy Policy and assess new legal/consent duties before release.
