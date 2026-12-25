# The Hangar V4 — compact conversation composer

This package is built directly from the supplied **The Hangar V3** archive. It changes the feed-page posting experience while retaining the V3 member profile and existing community flows.

## What changed

- Removed the large expandable composer that appeared above the conversation feed.
- Added a compact composer **beneath the conversation feed**.
- Kept the composer visible in its place; it is no longer opened or hidden by the "Start a Conversation" buttons.
- The compact composer includes conversation type, primary topic, title, post body, optional tags and a publish action.
- Poll choices appear only when Poll is selected.
- Existing "Start a Conversation" buttons now scroll to the composer below the feed.
- After publishing, the feed refreshes and the compact composer remains available for another post.
- Retained the signed-in My Profile page and profile editing from V3.

## Package contents

```text
stratocrux-hangar-v4/
  README-HANGAR-V4.md
  aviation/community/
    index.html              # updated compact feed composer
    ask.html                # preserved standalone composer page
    conversation.html       # preserved
    members.html             # preserved
    member.html              # preserved
    my-profile.html          # preserved V3 profile page
    community.js             # updated feed composer behavior
    community.css            # updated compact composer styling
```

## Before uploading

1. Make a backup branch or commit in GitHub Desktop.
2. Extract this ZIP.
3. In the new `aviation/community/community.js`, find `RECAPTCHA_ENTERPRISE_SITE_KEY` near the top.
4. Replace `PASTE_RECAPTCHA_ENTERPRISE_SITE_KEY_HERE` with the **same working public site key already registered in Firebase App Check**. Do not post the key into chat.
5. Copy the package's `aviation/community/` folder over the same folder in your repository.
6. Do **not** replace `aviation/community/firebase-config.js`, Firestore rules, brand assets or unrelated files. They are not included in this ZIP.
7. Commit and push the changes to trigger the Cloudflare Pages deployment.

## Test after deployment

- Visit The Hangar while signed out. The compact area should show a small sign-in prompt beneath the feed.
- Sign in with a verified account. The posting form should appear beneath the feed without opening a large panel.
- Select Question, Discussion, Field Note and Poll. Poll choices should appear only for Poll.
- Publish a test conversation and confirm it appears in the feed.
- Confirm the form resets but remains available beneath the feed.
- Open My Profile, edit the display name, role and bio, and save.
- Open a member profile, a conversation and its replies to confirm the existing community pages still load.

## Notes

- No Firestore schema or security-rule changes are included or required by this package.
- The existing `questions`, `answers` and `profiles` collections are retained.
- Firebase authentication, App Check initialization and the existing profile-page logic are preserved. The site key placeholder must be replaced with your current working key before deployment.
- I verified the package structure, JavaScript syntax, key HTML IDs and CSS structure locally. A live Firebase/browser deployment test is not possible from this workspace, so perform the test checklist after deploying.
