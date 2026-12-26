# StratoCrux full project package

This archive contains the complete website project, including The Hangar, Firebase/community files, Aviation, Data, SQL lessons, practice datasets, SQL Lab, shared brand assets, and the UI/theme files.

## Install

1. Make a backup of your current repository folder or create a Git branch before replacing files.
2. Extract this archive. It contains a `stratocrux-web/` folder.
3. Copy the **contents** of that folder into the root of your existing `stratocrux-web` Git repository and allow files to be replaced.
4. Do not delete or replace your repository's hidden `.git` folder. It is intentionally not included in this archive.
5. Review the changes in GitHub Desktop, then commit and push.

## Important fixes included

- Expanded the Aviation homepage with original animated flight-scene artwork, illustrated aviation disciplines, a flight-phase timeline, a featured explainer, and a stronger Hangar/community section.
- Added an Instagram follow panel on Aviation and connected the live `@stratocrux` profile in the parent footer.

- Restored a prominent route to **The Hangar** from the Aviation homepage navigation and a dedicated homepage feature panel.
- Preserved the complete Hangar pages, styling, Firebase configuration, community JavaScript, and Firestore rules.
- Added the missing `data/ui/` theme files and connected them to the Data homepage so the modern UI and light/dark theme apply there too.
- Corrected broken relative asset and practice-lab links on the SQL landing page.
- Preserved the existing SQL Lab app, worker, datasets, and practice-lab datasets.

## Deployment checks

After deploying, test:
- Parent homepage and division links.
- Aviation homepage and The Hangar link.
- Hangar browsing, sign-in, posting, replies, member profiles, and sign-out.
- Data homepage, SQL lessons, Practice Lab, and SQL Lab.
- Light and dark mode on Parent, Aviation, The Hangar, and Data pages.

The `.git` directory is excluded intentionally so this package can replace the working project files without overwriting local Git history or branch metadata.

## Admin Console setup (new)

The full project now includes the protected Admin API under `/functions/api/`. The Admin interface is a separate Windows desktop app and is not hosted as a public website page.

Before using it, follow **`ADMIN-DASHBOARD-SETUP.md`**. You must configure the dedicated Google service account as a Cloudflare encrypted Secret, add the administrator Firebase UID to `ADMIN_UIDS`, configure `ADMIN_ALLOWED_ORIGINS=app://localhost` (and keep `ALLOWED_ORIGINS` for the website form), then redeploy, and publish the updated `aviation/firebase/firestore.rules` separately in Firebase Console. The service-account JSON is not included in this archive.

The root `_routes.json` ensures Pages Functions run only for `/api/*` requests; ordinary website pages remain static.
