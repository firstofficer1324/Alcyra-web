# StratoCrux UI Refresh — Option 3 Wing / Modern Minimal

This is a **targeted overlay package** for the existing `stratocrux-web` GitHub repository. It does not replace the whole repository.

## Visual system
- Approved Option 3 Minimal Wing mark is used as the shared symbol.
- Light mode is the default: white/off-white surfaces, refined typography, softer borders and calmer navigation.
- Dark mode switches to a deep blue/navy palette, not pure black.
- Parent, Aviation and Data retain their cyan, blue and mint accents.
- A theme toggle appears in the site headers. Each Pages hostname saves its own theme preference locally in that browser.
- Aviation's Hangar, SQL learning pages, SQL Lab and practice area keep their existing content and interactions. The SQL code editor itself remains dark for readability.

## What is included
- Parent homepage header, brand mark and theme support.
- Aviation homepage and article header/visual theme support.
- Hangar V4 pages receive the shared header/theme treatment; `community.js` is intentionally not included or replaced.
- Data homepage, SQL hub, lesson pages, practice lab and interactive SQL lab receive the shared theme support.
- Option 3 wing symbol assets and light/dark SVG lockups for Aviation and Data.

## Before applying
1. In GitHub Desktop, create a backup branch from your current `main` branch, e.g. `before-modern-minimal-ui`.
2. Extract this ZIP.
3. Copy/merge the contents into the repository root, preserving the folders. Allow replacement of the included HTML pages and brand SVGs.
4. **Do not delete files that are not present in this ZIP.** The package is a focused overlay, not a full repository export.
5. Review the changed-file list in GitHub Desktop, then commit and push.

## Files this package changes
- `index.html`
- `assets/brand/stratocrux-symbol.svg`, `stratocrux-symbol-dark.svg`, `stratocrux-wordmark.svg`, `stratocrux-wordmark-dark.svg`, `favicon.svg`
- `aviation/index.html`, `aviation/how-aircraft-fly.html`
- `aviation/community/ask.html`, `conversation.html`, `index.html`, `member.html`, `members.html`, `my-profile.html`
- `aviation/assets/brand/*` logo/theme assets
- `data/index.html`
- `data/sql/*.html` lesson and hub pages
- `data/sql/practice-lab/index.html`
- `data/sql/sql-lab/index.html`
- New `ui/`, `aviation/ui/`, `data/ui/` theme CSS and JS files

## Preserved
- No Firestore rules or Firebase configuration are included.
- No `aviation/community/community.js` replacement is included.
- No SQL Lab `app.js`, worker, datasets, SQL lesson content files or existing stylesheets are replaced.
- Existing page content is retained except for a few hero/navigation labels changed to sentence/title case.

## Rollback
Switch back to your backup branch or revert the single UI refresh commit. Do not overwrite your repo with the ZIP as a whole; merge the folder contents instead.
