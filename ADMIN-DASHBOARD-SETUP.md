# StratoCrux Admin Desktop - Backend Setup

The administration interface is a separate Windows desktop application. The public website does **not** serve an `/admin/` page. The website repository contains only the protected Cloudflare Pages API at `/api/admin`, which the desktop application calls over HTTPS. The API URL is reachable on the public internet, but all management actions require a valid, verified Firebase ID token and an allowlisted administrator UID. It returns no management data to ordinary site visitors.

## What remains in the website repository

- `functions/api/admin.js`: privileged admin API, protected by Firebase ID-token verification and a server-side UID allowlist.
- `functions/api/website-submission.js`: public form intake into a private Firestore collection.
- `_routes.json`: routes only `/api/*` through Cloudflare Pages Functions.
- No `/admin/` HTML/CSS/JavaScript dashboard is deployed to the public site.

## Required Cloudflare setup

In Cloudflare Dashboard → Workers & Pages → the `stratocrux` Pages project → Settings → Variables and Secrets, configure these for Production:

| Name | Type | Value |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Secret | Full JSON contents of a dedicated Google service-account key |
| `ADMIN_UIDS` | Variable | Firebase Authentication UID(s) allowed to administer StratoCrux, comma-separated |
| `ADMIN_ALLOWED_ORIGINS` | Variable | Exactly `app://localhost` |
| `ALLOWED_ORIGINS` | Variable | `https://stratocrux.pages.dev` (plus exact public website domain(s), if any) for the public website-form endpoint |

Do not put the service-account JSON in GitHub, this repository, the desktop app, a `.env` file or a message. It must remain a Cloudflare encrypted Secret.

## Google Cloud service account

Create a dedicated service account in the `stratocrux-aviation-community` project. Grant only:

- Firebase Authentication Admin (`roles/firebaseauth.admin`) for listing, updating, disabling and deleting user accounts.
- Cloud Datastore User (`roles/datastore.user`) for Firestore REST API access.

Ensure Identity Toolkit API and Cloud Firestore API are enabled. Create a JSON key and place its full contents in the Cloudflare encrypted Secret described above. Keep an offline backup in a secure password manager or encrypted vault.

## Add your administrator account

1. Open Firebase Console → Authentication → Users.
2. Sign in using the account you want to use for administration.
3. Copy its Firebase UID and ensure its email is verified.
4. Add the UID to `ADMIN_UIDS` in Cloudflare.
5. Use a dedicated admin account with a strong password and MFA where available. Only allowlist trusted administrators.

The API returns no member or moderation data until the signed-in UID is allowlisted.

## Deploy backend

1. Replace the local website repository with the companion website project files.
2. Commit and push to the GitHub repository connected to Cloudflare Pages.
3. Wait for the Pages deployment to complete.
4. Publish the updated `aviation/firebase/firestore.rules` separately in Firebase Console → Firestore Database → Rules.
5. Trigger a fresh Cloudflare deployment after adding or changing production variables/secrets.

## Build and run desktop application

Use the separate `stratocrux-admin-desktop` folder/package. Install Node.js 22 LTS or newer on Windows and run `BUILD-WINDOWS.bat`. It creates an NSIS installer and a portable EXE under `dist/`. See the desktop app README for details.

The desktop app serves its UI locally under the secure custom origin `app://localhost` and calls `https://stratocrux.pages.dev/api/admin`. Internet access is required for Firebase sign-in and live data. Google sign-in should be tested in the packaged Windows app; email/password is available as a fallback if an OAuth flow is blocked by the desktop webview.

## Security design

- Firebase ID tokens are verified cryptographically on the backend.
- The backend checks token audience, issuer, expiry, email verification and UID membership in `ADMIN_UIDS`.
- Destructive actions require a recent sign-in (15 minutes).
- Google service-account credentials remain in Cloudflare Secrets, never in the desktop executable.
- Firestore private reports, website submissions and admin audit records are accessed only through the privileged backend.
- Ordinary users cannot read or modify private report, submission or admin-audit collections using the Firebase client SDK.
- Management actions are recorded in `adminAuditLogs`.

## Website form inbox

The public grievance/contact form posts to `/api/website-submission`, which stores the submission in `websiteSubmissions`. The desktop app reads and manages those records through the protected `/api/admin` API. FormSubmit email notification is a separate delivery path and must be configured/activated in `legal/legal-config.js`.

## Test before relying on it

- Confirm `https://stratocrux.pages.dev/admin/` no longer serves an admin dashboard after deployment.
- Confirm the desktop app opens locally and can sign in.
- Test a non-allowlisted Firebase user: the backend must deny access and return no private data.
- Test the allowlisted admin account: the overview should load live data.
- Test member edit/suspend/reactivate on a disposable account.
- Test conversation edit and deletion on disposable content.
- Test both in-product reports and website form submissions.
- Confirm a suspended user can no longer write Hangar content.

## Operational limitations

- The initial console loads bounded pages: members in blocks of 100, recent conversations/reports/submissions in bounded lists. Extend pagination before the community grows materially.
- There is no bulk export, attachments, automatic email replies, desktop auto-update or offline mode in version 1.0.
- Configure Cloudflare rate limiting/WAF for `/api/website-submission` before public traffic scales.
- The Windows application is not code-signed. SmartScreen may show an unknown-publisher warning until a signing certificate is used.
- Keep the Windows user account and Firebase administrator credentials protected. Sign out on shared devices.
