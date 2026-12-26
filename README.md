# StratoCrux Website

StratoCrux is a multi-division learning platform with Aviation, The Hangar community, and Data/SQL learning experiences. The project is a static website hosted on Cloudflare Pages, with Firebase Authentication and Firestore supporting community accounts and content.

## Main areas

- `/` — StratoCrux parent homepage.
- `/aviation/` — Aviation learning and Aircraft Basics.
- `/aviation/community/` — The Hangar community.
- `/data/` — Data learning hub, SQL lessons, Practice Lab and interactive SQL Lab.
- `/legal/` — Privacy, Terms, Community Guidelines, Disclaimers and Reports & Grievance.

## Admin Console

The Admin Console can manage Firebase Authentication members, edit public member profiles, suspend/reactivate accounts, remove accounts, edit/delete Hangar conversations, review private Hangar reports, manage website form submissions, and inspect an admin audit trail.

The admin interface is a separate Windows desktop application. This website repository contains the protected `/api/admin` backend only; no dashboard page is served on the public site. The `/api/admin` route is a server-side API endpoint, not a browser dashboard, and requires a valid Firebase ID token plus a server-side UID allowlist. Start with [ADMIN-DASHBOARD-SETUP.md](ADMIN-DASHBOARD-SETUP.md). Do not commit service-account keys or local `.dev.vars` files.

The root `_routes.json` limits Pages Function invocation to `/api/*`, leaving the rest of the site on the static Pages delivery path. See [Cloudflare Pages Functions routing](https://developers.cloudflare.com/pages/functions/routing/).

## Deploy

The project uses Cloudflare Pages Git integration. Commit and push the project files to the connected repository. Configure the Cloudflare backend settings listed in `ADMIN-DASHBOARD-SETUP.md` before using the desktop Admin app. Publish the updated `aviation/firebase/firestore.rules` in Firebase Console as a separate step.

## Important security notes

- Never put `FIREBASE_SERVICE_ACCOUNT_JSON` in browser code, HTML, Git or a public environment file.
- Keep `ADMIN_UIDS` restricted to trusted, verified administrator accounts.
- Website grievance submissions are stored in the private `websiteSubmissions` collection and notified by FormSubmit once `legal/legal-config.js` has a configured contact inbox and FormSubmit activation is complete.
- Hangar reports and website form submissions are readable only through the allowlisted admin backend.
- Test every destructive admin action on disposable records before using it on real members or conversations.
