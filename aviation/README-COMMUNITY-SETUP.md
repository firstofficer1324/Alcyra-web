# StratoCrux Aviation Community - MVP setup

This release adds a website-first aviation community to the existing static StratoCrux Aviation site.

## What is included

- `aviation/index.html` - community-first Aviation homepage with direct community navigation.
- `aviation/community/index.html` - public discussion feed (browse without signing in).
- `aviation/community/question.html` - public question detail and answers.
- `aviation/community/ask.html` - create a question (verified sign-in required).
- `aviation/community/login.html` - Google and email/password authentication.
- `aviation/community/community.js` - Firebase Auth and Firestore client.
- `aviation/community/community.css` - responsive community UI.
- `aviation/community/firebase-config.js` - browser Firebase configuration placeholders.
- `firebase/firestore.rules` - baseline Firestore security rules.

## Backend choice

This MVP uses Firebase Authentication + Cloud Firestore on the no-cost Spark plan. Firebase provides email/password verification and Google sign-in. Firestore is a natural fit for public questions and nested answers. The community remains browseable without an account; writing requires a verified account.

Firebase currently documents a free Firestore allowance of 50,000 document reads/day, 20,000 writes/day, 1 GiB stored data and 10 GiB/month outbound transfer. Firebase Auth free-tier limits also apply. Check current usage in Firebase Console as the project grows.

## Before uploading this package

1. Download this ZIP and extract it.
2. Copy the package contents into the root of your local `stratocrux-web` repository.
3. Allow `aviation/index.html` to be replaced.
4. Add the new `aviation/community/` directory and the root-level `firebase/` directory.
5. Do not delete `aviation/assets/brand/` or any existing article files.

## Create the Firebase project

1. Open https://console.firebase.google.com/ and create a project named `StratoCrux Aviation Community`.
2. Keep the project on the **Spark (no-cost)** plan. Do not enable billing for this pilot.
3. Register a Web App, e.g. `StratoCrux Aviation Website`.
4. Copy the web app configuration shown by Firebase.
5. Open `aviation/community/firebase-config.js` and replace each `PASTE_...` placeholder with the matching value from Firebase. The Firebase web config is intended to be used in the browser. Never paste a service-account JSON file, private key or Admin SDK credential into this file or any website code.

Example shape (use your own values):

```js
export const firebaseConfig = {
  apiKey: "YOUR_WEB_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_WEB_APP_ID"
};
```

## Enable authentication

In Firebase Console:

1. Open **Authentication → Get started**.
2. Under Sign-in method, enable **Email/Password**.
3. Enable **Google** and choose the project support email.
4. Under Authentication settings / Authorized domains, add:
   `stratocrux-aviation.pages.dev`
5. Keep email verification enabled. This MVP requires `email_verified == true` before members can publish questions or answers.

Google sign-in uses a popup. If the browser blocks it, allow popups for the site and retry.

## Create Firestore

1. Open **Firestore Database → Create database**.
2. Choose **Production mode**.
3. For an India-based early audience, choose `asia-south1 (Mumbai)` if it is offered. Firestore location is an important one-time choice; select the location deliberately.
4. After the database is created, open the **Rules** tab.
5. Replace the rules with the complete contents of `firebase/firestore.rules` and click **Publish**.

Do not use Firestore Test Mode for a public community. The supplied rules allow public reads of questions, answers and public profile fields, but restrict creating and editing content to the owner of a verified account. Private email addresses are not stored in public profile documents. Roles are self-described and are not presented as verified credentials.

## Deploy the website

1. Commit and push the changes to the `main` branch of `stratocrux-web`.
2. Cloudflare Pages should deploy the `aviation/` root project automatically.
3. Visit:
   `https://stratocrux-aviation.pages.dev/community/`

The existing Aviation homepage now links to the community.

## Smoke test

1. Open the public feed in a signed-out browser window. It should load without requiring an account.
2. Click **Ask a Question** while signed out. The page should offer sign-in / account creation.
3. Create an email/password account. Firebase sends a verification email. Verify it, then sign in again.
4. Alternatively, test Google sign-in after enabling that provider.
5. Publish a test question, open its detail page, and post a test answer.
6. Confirm the question and answer are visible in a signed-out browser window.
7. Test the report button and confirm the report appears in the Firestore `reports` collection (reports are not readable from the client).

## Data model

- `profiles/{uid}`: display name, self-described role, short bio, timestamps. No email address is stored here.
- `questions/{questionId}`: title, body, category, tags, author UID, timestamps.
- `questions/{questionId}/answers/{answerId}`: answer body, author UID, timestamps.
- `reports/{reportId}`: reporter UID, target, reason and details. Reports are write-only from the client and should be reviewed in Firebase Console by the project owner.

## Important limitations of this first release

- No admin dashboard yet. Review reports and remove abusive material manually in Firebase Console.
- No automatic rate limiting per user yet. Email verification and Firebase Auth protections are the first anti-spam layer. Before inviting a large public audience, add Firebase App Check (reCAPTCHA v3) and stricter posting throttles.
- No private messages, direct messages, live chat, votes, accepted-answer workflow or member directory yet.
- The feed loads the latest 25 questions and filters those results in the browser. This is intentionally small for the first pilot.
- Search is limited to the currently loaded 25 questions; it is not a full-text search service.
- Questions and answers are public. Do not post personal data, confidential documents, licence numbers, or operationally sensitive information.
- Community content is educational discussion, not approved operational, maintenance, legal or regulatory guidance.
- Firebase free quotas are not unlimited. Monitor Firestore reads/writes, storage, Auth limits and quota alerts. Firebase documents the current free quotas in its pricing and product-limit pages.

## Security notes

- Firestore Security Rules are essential. Never replace them with open Test Mode rules.
- The Firebase web config is public by design; Firestore Rules control data access.
- Never expose service-account JSON, private keys or Admin SDK credentials in the repository.
- Professional roles are self-declared in this MVP. Do not label users as verified pilots/instructors until a credential-review process exists.
- The MVP prohibits client-side deletion. The project owner can review reports and remove abusive documents in Firebase Console.
