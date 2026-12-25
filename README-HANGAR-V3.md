# The Hangar V3: Inline posting + My Profile

This release adds two requested features to the existing StratoCrux Aviation community:

1. **Inline conversation composer on The Hangar feed** – members can start a Question, Discussion, Field Note or Poll without leaving the feed. On successful publish, the panel closes and the feed refreshes.
2. **Dedicated My Profile page** – signed-in members can view and edit their display name, self-described role and bio at `community/my-profile.html`. The account email is displayed only to the signed-in owner and is not written to the public Firestore profile document.

## Files in this package

- `aviation/community/index.html` – inline composer added to The Hangar feed.
- `aviation/community/ask.html` – profile navigation added; standalone composer remains available.
- `aviation/community/conversation.html` – profile navigation added.
- `aviation/community/members.html` and `member.html` – profile navigation added.
- `aviation/community/community.js` and `community.css` – composer and profile behaviour/styling.
- `aviation/community/my-profile.html` – new dedicated signed-in profile page.

## Important preservation steps

- Do **not** replace `aviation/community/firebase-config.js`.
- The generated `community.js` intentionally contains a placeholder for the reCAPTCHA Enterprise **site key**. Before replacing your existing file, copy the current public `RECAPTCHA_ENTERPRISE_SITE_KEY` value from your working `community.js` into the new file. This is the same site key already registered in Firebase App Check. Do not use a reCAPTCHA secret key or Firebase API key in this setting.
- Do **not** replace `firebase-config.js`, publish new Firestore rules, or change App Check enforcement. Firestore rules do not need to change for these features. The profile editor only updates existing allowed fields: `displayName`, `role`, `bio` and `updatedAt`.
- Existing question/answer collections and document paths are preserved.

## Install

Merge the extracted `aviation/` folder into the repository root, replacing only matching files. Keep existing article files, brand assets and Firebase config. Commit and push to `main`; Cloudflare should deploy the Aviation project.

## Test after deployment

1. Sign out and open `/community/`. Verify the feed remains public.
2. Click **START A CONVERSATION** on the Hangar page. Confirm the composer expands in place.
3. While signed out, confirm it offers sign-in without losing the return path.
4. Sign in with a verified account, publish a test conversation, and confirm the feed refreshes without navigating away.
5. Confirm the header displays **MY PROFILE** when signed in.
6. Open `/community/my-profile.html`, edit display name/role/bio, save and reload.
7. Open the public member profile and confirm updated public fields are visible, but the account email is not.
8. Test Google sign-in, email sign-in, replies, reporting, App Check and the original article.
