# StratoCrux Aviation — The Hangar V2

This is an overlay upgrade for the existing StratoCrux Aviation website. It turns the question-only community MVP into a public, topic-centred aviation discussion network.

## What V2 adds

- A more complete public landing page for **The Hangar**.
- Public conversation feed with **Latest**, **Trending**, **Unanswered** and **Resolved** filters.
- Search over the latest 50 loaded conversations, plus category and format filters.
- Four post formats: **Question**, **Discussion**, **Field Note** and **Poll**.
- A generic conversation composer.
- Canonical individual conversation pages at `conversation.html?id=...`.
- A `question.html` redirect so old question links continue to work.
- Replies, reply counts for new V2 posts, accepted answers and resolved-question workflow.
- Poll voting (one vote document per signed-in member; individual votes are private and only aggregate option totals are public).
- Helpful votes on conversations.
- Public member directory and member profile pages, with owner-only profile editing for display name, self-described role and bio.
- In-site report form for conversations and replies.
- Existing Google/email sign-in flow retained.
- Firebase App Check initialisation retained.
- `ensureProfile()` uses a Firestore transaction to avoid concurrent profile-creation races.
- Updated Firestore rules keep public reading open while requiring email-verified authentication for contributions, and enforce that a new post author ID matches the signed-in member.

## Package structure

Copy the contents of this ZIP into the root of the existing `stratocrux-web` repository, merging the `aviation` and `firebase` folders.

- `aviation/index.html` — updated Aviation homepage wording; points to The Hangar.
- `aviation/community/` — replacement community pages, styling and JavaScript.
- `firebase/firestore.rules` — updated Firestore security rules.

**Intentionally not included:** `aviation/community/firebase-config.js`. Preserve your existing Firebase Web App configuration file exactly as it is.

## Critical: preserve your App Check site key

The replacement `aviation/community/community.js` contains this placeholder:

`PASTE_RECAPTCHA_ENTERPRISE_SITE_KEY_HERE`

Before deploying, open your current `aviation/community/community.js`, copy the existing value of `RECAPTCHA_ENTERPRISE_SITE_KEY`, and paste it into the replacement file. Use the same public website site key already registered in Firebase App Check. Do not use a reCAPTCHA secret key, Firebase Admin SDK credential or service-account JSON file.

Do not overwrite `aviation/community/firebase-config.js`.

## Recommended deployment order

1. Create a backup branch, for example `hangar-v2`, or ensure you have a recent repository backup.
2. Extract this ZIP.
3. Merge its `aviation/` folder into the existing repository. Allow the included `aviation/index.html` and community files to replace the older versions. Keep `aviation/assets/`, `aviation/how-aircraft-fly.html`, and `aviation/community/firebase-config.js`.
4. Add the new `aviation/community/conversation.html`, `members.html` and `member.html` files.
5. Paste your existing App Check site key into the new `community.js`.
6. In Firebase Console → Firestore Database → Rules, publish the full contents of this package's `firebase/firestore.rules`.
7. Only after the rules publish successfully, commit and push the website files to `main`.
8. Let Cloudflare Pages deploy the Aviation project.

The new client posts a reply using an atomic write batch: it creates the answer and increments the parent conversation's reply count together. The supplied rules validate that the matching answer exists in the same batch. The rules also temporarily permit the previous question-only client's legacy post shape, so the rules can be published immediately before the new website deploy without breaking the currently live form. They additionally validate poll creation and one-vote-per-member aggregate updates; individual poll vote documents are private to their owner.

## Existing data compatibility

V2 deliberately keeps the existing Firestore collection names:

- `profiles/{uid}`
- `questions/{conversationId}` — collection name retained for compatibility; new documents include `type`.
- `questions/{conversationId}/answers/{answerId}` — these are displayed as replies.
- `questions/{conversationId}/votes/{uid}`
- `questions/{conversationId}/pollVotes/{uid}`
- `reports/{reportId}`

Existing documents without a `type` field are displayed as legacy `question` posts. Existing answer documents remain visible. Legacy posts without `replyCount` show a generic replies label until a V2 reply is added; the new client does not invent a historical reply count.

New conversations include `type` (`question`, `discussion`, `field-note`, or `poll`), `status`, `replyCount`, `acceptedAnswerId`, and `lastReplyId`. Polls also include `pollOptions`.

The public profile fields are display name, self-described role, bio and timestamps. Do not add email addresses, phone numbers, licence numbers, identity documents or other private data to `profiles`.

## V2 scope limits

- The feed loads the latest 50 conversations. Search and filters operate on this loaded set; this is not a full-text search service.
- Trending is a lightweight sort based on reply count and latest activity, not a personalised ranking algorithm.
- Votes are simple one-per-member helpful signals, not a sophisticated reputation system.
- Individual poll votes are private to the voting member; only per-option aggregate totals are public. Do not use polls for sensitive or confidential votes.
- No private messaging, notification system, admin dashboard, automatic per-user rate limiting, file attachments or verified-professional credential workflow yet.
- Reports are write-only for members and must be reviewed by moderators using Firebase Console until an admin tool is built.
- Professional roles remain self-described and must not be represented as verified credentials.
- Community discussions are educational. They are not approved operational, maintenance, safety, legal or regulatory guidance.

## Smoke test after deployment

1. Open `/community/` signed out. The page and conversation feed must be readable.
2. Search and filter by category, post type, Latest / Trending / Unanswered / Resolved.
3. Open an existing legacy question; its old answer documents should still display. Old `question.html?id=...` links should redirect to the canonical conversation page.
4. Sign in with Google using a verified account.
5. Create all four post types.
6. Add a reply; confirm the new reply appears and the reply count increments.
7. Create a poll and cast a vote. Confirm results update and the same member has only one vote document per poll.
8. Helpful-vote a conversation and remove the vote.
9. As the question author, mark a reply as accepted and reopen the question.
10. Open Members and an individual member profile; edit your own display name, self-described role and bio.
11. Submit a report and confirm it appears in the private `reports` collection.
12. Open the site signed out and confirm conversations, replies, public profiles and poll results remain readable.
13. Check the browser console and Firebase App Check metrics for errors.

## Rollback

If a problem appears, revert the community folder to the previous deployed version and republish the previous Firestore rules. Do not use Firestore Test Mode or broad `allow read, write: if true` rules as a rollback.


## Validation note

The JavaScript module syntax, HTML structure and internal page-asset paths were checked before packaging. The Firestore rules are supplied for publishing but have not been run through the Firebase Emulator Suite in this environment. After publishing, use the Firebase Rules simulator and complete the smoke test above, especially post creation, reply batches, poll creation/voting, and reports.
