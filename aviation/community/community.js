import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  initializeAppCheck, ReCaptchaEnterpriseProvider
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  updateProfile, sendEmailVerification, sendPasswordResetEmail,
  signOut, reload
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc,
  query, orderBy, limit, serverTimestamp, runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// Public reCAPTCHA Enterprise site key registered for this Firebase App Check app.
// Replace the placeholder with the SAME site key used when registering App Check in Firebase.
// This is a public site key, not a secret key. Never place a reCAPTCHA secret or service-account key here.
const RECAPTCHA_ENTERPRISE_SITE_KEY = "6LffW08uAAAAAHpPaumR86rIP7eTvLjEwz8bLnc6";

const CATEGORIES = [
  "Principles of Flight", "Meteorology", "Air Navigation", "Aircraft Systems",
  "Flight Operations", "Aviation Regulations", "Aircraft Engineering",
  "Training & Learning", "Other"
];
const configReady = Object.values(firebaseConfig).every(value => typeof value === "string" && value.trim() && !value.includes("PASTE_"));
const $ = id => document.getElementById(id);
let auth = null;
let db = null;
let currentUser = null;
let cachedQuestions = [];
let profileCache = new Map();

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function show(el, yes = true) { if (el) el.classList.toggle("hidden", !yes); }
function setStatus(id, message, kind = "") {
  const el = $(id); if (!el) return;
  el.textContent = message;
  el.className = (el.className.split(" ").filter(c => !["error", "success"].includes(c)).join(" ") + (kind ? ` ${kind}` : "")).trim();
}
function dateLabel(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== "function") return "JUST NOW";
  return timestamp.toDate().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }).toUpperCase();
}
function initials(name = "Member") { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase(); }
function safeNext() {
  const raw = new URLSearchParams(location.search).get("next") || "index.html";
  const candidate = new URL(raw, location.href);
  return candidate.origin === location.origin && candidate.pathname.includes("/community/") ? candidate.href : new URL("index.html", location.href).href;
}
function loginUrl(next = location.href) {
  return `login.html?next=${encodeURIComponent(next)}`;
}
function renderAuthNav(user) {
  const link = $("auth-nav");
  if (!link) return;
  if (user) {
    link.textContent = "SIGN OUT";
    link.href = "#signout";
    link.onclick = async event => { event.preventDefault(); await signOut(auth); location.href = "index.html"; };
  } else {
    link.textContent = "SIGN IN";
    link.href = loginUrl(location.href);
    link.onclick = null;
  }
}
function configWarning() {
  const message = "Community setup is not connected yet. Add your Firebase web-app configuration in firebase-config.js, then enable Authentication and deploy the supplied Firestore rules.";
  for (const id of ["feed-status", "question-status", "ask-gate", "auth-status"]) {
    const el = $(id);
    if (el) { el.textContent = message; show(el, true); }
  }
  show($("question-list"), false);
  show($("ask-form"), false);
  show($("question-content"), false);
  show($("answers-section"), false);
  show($("auth-form"), false);
  show($("google-auth-wrap"), false);
}
function appCheckConfigWarning() {
  const message = "Community security setup is incomplete. Add the registered reCAPTCHA Enterprise site key to community.js before using the community.";
  for (const id of ["feed-status", "question-status", "ask-gate", "auth-status"]) {
    const el = $(id);
    if (el) { el.textContent = message; show(el, true); }
  }
  show($("question-list"), false);
  show($("ask-form"), false);
  show($("question-content"), false);
  show($("answers-section"), false);
  show($("auth-form"), false);
  show($("google-auth-wrap"), false);
}
async function getProfile(uid) {
  if (profileCache.has(uid)) return profileCache.get(uid);
  try {
    const snap = await getDoc(doc(db, "profiles", uid));
    const profile = snap.exists() ? snap.data() : { displayName: "Community member", role: "other" };
    profileCache.set(uid, profile);
    return profile;
  } catch (error) {
    console.error("Profile lookup failed", error);
    return { displayName: "Community member", role: "other" };
  }
}
async function ensureProfile(user, role = "enthusiast") {
  if (!user || !user.emailVerified) return;

  const profileRef = doc(db, "profiles", user.uid);

  await runTransaction(db, async (transaction) => {
    const profileSnap = await transaction.get(profileRef);

    // Create the profile only if it does not already exist.
    if (profileSnap.exists()) return;

    const displayName = (
      user.displayName ||
      (user.email || "Aviation member").split("@")[0]
    ).slice(0, 60);

    transaction.set(profileRef, {
      displayName,
      role,
      bio: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  });

  profileCache.delete(user.uid);
}
function initCategoryControls() {
  const select = $("category-filter");
  const askSelect = $("question-category");
  if (select) CATEGORIES.forEach(category => select.add(new Option(category, category)));
  if (askSelect) CATEGORIES.forEach(category => askSelect.add(new Option(category, category)));
  const chips = $("topic-chips");
  if (chips) {
    ["Principles of Flight", "Meteorology", "Air Navigation", "Aircraft Systems", "Training & Learning"].forEach(category => {
      const button = document.createElement("button");
      button.type = "button"; button.className = "topic-chip"; button.textContent = category;
      button.addEventListener("click", () => {
        if (select) select.value = select.value === category ? "all" : category;
        renderFeed();
      });
      chips.appendChild(button);
    });
  }
}
async function loadFeed() {
  setStatus("feed-status", "Loading recent discussions…");
  try {
    const snapshot = await getDocs(query(collection(db, "questions"), orderBy("createdAt", "desc"), limit(25)));
    cachedQuestions = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderFeed();
    setStatus("feed-status", cachedQuestions.length ? `${cachedQuestions.length} RECENT DISCUSSIONS` : "NO DISCUSSIONS YET — START THE FIRST ONE.");
  } catch (error) {
    console.error(error);
    setStatus("feed-status", friendlyError(error), "error");
  }
}
async function renderFeed() {
  const list = $("question-list"); if (!list) return;
  const search = ($("search-input")?.value || "").trim().toLowerCase();
  const category = $("category-filter")?.value || "all";
  const filtered = cachedQuestions.filter(item => {
    const matchesCategory = category === "all" || item.category === category;
    const haystack = `${item.title || ""} ${item.body || ""} ${(item.tags || []).join(" ")}`.toLowerCase();
    return matchesCategory && (!search || haystack.includes(search));
  });
  list.innerHTML = "";
  for (const item of filtered) {
    const profile = await getProfile(item.authorId);
    const card = document.createElement("a");
    card.className = "question-card";
    card.href = `question.html?id=${encodeURIComponent(item.id)}`;
    const tags = Array.isArray(item.tags) ? item.tags.slice(0, 3) : [];
    card.innerHTML = `
      <div class="question-card-top"><span class="category-label">${escapeHTML(item.category || "AVIATION")}</span><span class="detail-meta">${dateLabel(item.createdAt)}</span></div>
      <h3>${escapeHTML(item.title || "Untitled question")}</h3>
      <p class="question-excerpt">${escapeHTML((item.body || "").slice(0, 230))}${(item.body || "").length > 230 ? "…" : ""}</p>
      <div class="question-card-bottom"><span class="author-line"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span> ${escapeHTML(profile.displayName || "Community member")} · SELF-DESCRIBED ${escapeHTML((profile.role || "member").toUpperCase())}</span><span class="tag-list">${tags.map(tag => `<span class="tag-pill">${escapeHTML(tag)}</span>`).join("")}</span></div>`;
    list.appendChild(card);
  }
  show($("empty-state"), filtered.length === 0);
  if ($("result-count")) $("result-count").textContent = `${filtered.length} MATCHING DISCUSSION${filtered.length === 1 ? "" : "S"} · LATEST 25`;
  document.querySelectorAll(".topic-chip").forEach(button => button.classList.toggle("active", button.textContent === category));
}
function showAskGate(user) {
  const gate = $("ask-gate"); const form = $("ask-form");
  if (!gate || !form) return;
  show(form, false); show(gate, true);
  if (!user) {
    gate.innerHTML = `<h3>Sign in to ask the community</h3><p>You can browse discussions without an account. Sign in with Google or email to publish a question.</p><a class="button" href="${escapeHTML(loginUrl(location.href))}">SIGN IN / CREATE ACCOUNT ↗</a>`;
  } else if (!user.emailVerified) {
    gate.innerHTML = `<h3>Verify your email to contribute</h3><p>We've limited posting to verified accounts to reduce spam. Check your inbox for the Firebase verification email.</p><button class="button" id="gate-resend" type="button">RESEND VERIFICATION</button><span class="inline-status" id="gate-status"></span>`;
    $("gate-resend")?.addEventListener("click", async () => {
      try { await sendEmailVerification(user); setStatus("gate-status", "Verification email sent.", "success"); }
      catch (error) { setStatus("gate-status", friendlyError(error), "error"); }
    });
  } else show(form, true), show(gate, false);
}
async function handleAskSubmit(event) {
  event.preventDefault();
  if (!currentUser || !currentUser.emailVerified) return showAskGate(currentUser);
  const button = $("submit-question"); button.disabled = true;
  setStatus("ask-status", "Publishing your question…");
  const title = $("question-title").value.trim();
  const body = $("question-body").value.trim();
  const category = $("question-category").value;
  const tags = $("question-tags").value.split(",").map(item => item.trim().toLowerCase().replace(/[^a-z0-9 -]/g, "")).filter(Boolean).slice(0, 5);
  try {
    const reference = await addDoc(collection(db, "questions"), {
      title, body, category, tags, authorId: currentUser.uid,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    location.href = `question.html?id=${encodeURIComponent(reference.id)}`;
  } catch (error) {
    setStatus("ask-status", friendlyError(error), "error");
    button.disabled = false;
  }
}
async function loadQuestion() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id) return setStatus("question-status", "This discussion link is missing its question ID.", "error");
  try {
    const snap = await getDoc(doc(db, "questions", id));
    if (!snap.exists()) return setStatus("question-status", "This discussion could not be found. It may have been removed.", "error");
    const item = { id, ...snap.data() };
    const profile = await getProfile(item.authorId);
    document.title = `${item.title} | StratoCrux Aviation`;
    const container = $("question-content");
    container.innerHTML = `
      <div class="category-label">${escapeHTML(item.category || "AVIATION")}</div>
      <h1>${escapeHTML(item.title)}</h1>
      <div class="detail-meta"><span>POSTED ${dateLabel(item.createdAt)}</span><span>${(item.tags || []).length ? (item.tags || []).map(escapeHTML).join(" · ") : "COMMUNITY QUESTION"}</span></div>
      <div class="question-body">${escapeHTML(item.body)}</div>
      <div class="detail-author"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span><div><strong>${escapeHTML(profile.displayName || "Community member")}</strong><small>SELF-DESCRIBED ${(profile.role || "member").toUpperCase()}</small></div></div>
      <div class="detail-actions"><button class="report-button" id="report-question" type="button">REPORT THIS QUESTION</button></div>`;
    show(container, true); show($("question-status"), false); show($("answers-section"), true);
    $("report-question")?.addEventListener("click", () => reportContent("question", item.id));
    await loadAnswers(item.id);
  } catch (error) {
    console.error(error); setStatus("question-status", friendlyError(error), "error");
  }
}
async function loadAnswers(questionId) {
  const list = $("answers-list");
  try {
    const snapshot = await getDocs(query(collection(db, "questions", questionId, "answers"), orderBy("createdAt", "asc"), limit(50)));
    $("answer-count").textContent = `${snapshot.size} ANSWER${snapshot.size === 1 ? "" : "S"}`;
    list.innerHTML = "";
    if (snapshot.empty) list.innerHTML = `<div class="no-answers">No answers yet. If you can help, share what you know.</div>`;
    for (const answerDoc of snapshot.docs) {
      const answer = { id: answerDoc.id, ...answerDoc.data() };
      const profile = await getProfile(answer.authorId);
      const card = document.createElement("article"); card.className = "answer-card";
      card.innerHTML = `<div class="answer-head"><span class="answer-author"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span><span><strong>${escapeHTML(profile.displayName || "Community member")}</strong><small>SELF-DESCRIBED ${(profile.role || "member").toUpperCase()} · ${dateLabel(answer.createdAt)}</small></span></span><button class="report-button" type="button">REPORT</button></div><p>${escapeHTML(answer.body || "")}</p>`;
      card.querySelector(".report-button").addEventListener("click", () => reportContent("answer", answer.id));
      list.appendChild(card);
    }
  } catch (error) { list.innerHTML = `<div class="no-answers">${escapeHTML(friendlyError(error))}</div>`; }
  renderAnswerComposer(questionId);
}
function renderAnswerComposer(questionId) {
  const box = $("answer-composer"); if (!box) return;
  if (!currentUser) {
    box.innerHTML = `<h3>Have something to add?</h3><p class="question-excerpt">Sign in to share an explanation or answer.</p><a class="button" href="${escapeHTML(loginUrl(location.href))}">SIGN IN TO ANSWER ↗</a>`;
  } else if (!currentUser.emailVerified) {
    box.innerHTML = `<h3>Verify your email to answer</h3><p class="question-excerpt">Posting is available to verified members. Check your inbox or resend the verification email.</p><button class="button" id="answer-resend" type="button">RESEND VERIFICATION</button><span class="inline-status" id="answer-status"></span>`;
    $("answer-resend")?.addEventListener("click", async () => {
      try { await sendEmailVerification(currentUser); setStatus("answer-status", "Verification email sent.", "success"); }
      catch (error) { setStatus("answer-status", friendlyError(error), "error"); }
    });
  } else {
    box.innerHTML = `<h3>Share your answer</h3><form id="answer-form"><textarea id="answer-body" minlength="20" maxlength="5000" required placeholder="Explain your reasoning, add context and include references where useful."></textarea><div class="form-actions"><button class="button" id="submit-answer" type="submit">POST ANSWER ↗</button><span class="inline-status" id="answer-status" role="status"></span></div></form>`;
    $("answer-form").addEventListener("submit", async event => {
      event.preventDefault();
      const button = $("submit-answer"); button.disabled = true;
      setStatus("answer-status", "Posting answer…");
      try {
        await addDoc(collection(db, "questions", questionId, "answers"), {
          body: $("answer-body").value.trim(), authorId: currentUser.uid,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await loadAnswers(questionId);
      } catch (error) { setStatus("answer-status", friendlyError(error), "error"); button.disabled = false; }
    });
  }
}
async function reportContent(targetType, targetId) {
  if (!currentUser || !currentUser.emailVerified) {
    alert("Please sign in with a verified account before submitting a report."); return;
  }
  const reason = prompt("Why are you reporting this content? Enter one of: spam, harassment, misinformation, unsafe-advice, other", "other");
  if (!reason) return;
  const normalReason = reason.trim().toLowerCase();
  const allowed = ["spam", "harassment", "misinformation", "unsafe-advice", "other"];
  if (!allowed.includes(normalReason)) return alert(`Choose one of: ${allowed.join(", ")}`);
  const details = prompt("Optional details (up to 1,000 characters):", "") || "";
  try {
    await addDoc(collection(db, "reports"), { reporterId: currentUser.uid, targetType, targetId, reason: normalReason, details: details.slice(0, 1000), createdAt: serverTimestamp() });
    alert("Thank you. Your report has been submitted for review.");
  } catch (error) { alert(friendlyError(error)); }
}
function showLoginMode(mode) {
  const signup = mode === "signup";
  show($("signup-fields"), signup);
  $("tab-signin")?.classList.toggle("active", !signup);
  $("tab-signup")?.classList.toggle("active", signup);
  if ($("auth-submit")) $("auth-submit").innerHTML = signup ? "CREATE ACCOUNT <span>↗</span>" : "SIGN IN <span>↗</span>";
  if ($("auth-password")) $("auth-password").autocomplete = signup ? "new-password" : "current-password";
  show($("forgot-password"), !signup);
}
async function handleAuthForm(event) {
  event.preventDefault();
  const signup = $("tab-signup")?.classList.contains("active");
  const email = $("auth-email").value.trim(); const password = $("auth-password").value;
  const button = $("auth-submit"); button.disabled = true; setStatus("auth-status", signup ? "Creating your account…" : "Signing in…");
  try {
    if (signup) {
      const displayName = $("display-name").value.trim();
      if (displayName.length < 2) throw new Error("Please enter a display name with at least two characters.");
      if (password.length < 8) throw new Error("Use a password with at least eight characters.");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName });
      await ensureProfile(credential.user, $("member-role").value);
      await sendEmailVerification(credential.user);
      show($("verification-panel"), true);
      setStatus("auth-status", "Account created. Verify your email before posting.", "success");
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await reload(credential.user);
      if (!credential.user.emailVerified) {
        show($("verification-panel"), true);
        setStatus("auth-status", "Your email is not verified yet. Check your inbox or resend the verification link.", "error");
      } else {
        await ensureProfile(credential.user);
        location.href = safeNext();
      }
    }
  } catch (error) { setStatus("auth-status", friendlyError(error), "error"); }
  finally { button.disabled = false; }
}
async function handleGoogleSignIn() {
  const button = $("google-signin"); if (button) button.disabled = true;
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    await ensureProfile(result.user);
    location.href = safeNext();
  } catch (error) { setStatus("auth-status", friendlyError(error), "error"); }
  finally { if (button) button.disabled = false; }
}
function friendlyError(error) {
  const code = error?.code || "";
  const messages = {
    "permission-denied": "This action was blocked by the database security rules. Check that the supplied Firestore rules are deployed and that your email is verified.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account already exists for this email. Try signing in instead.",
    "auth/weak-password": "Choose a stronger password with at least eight characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account was found for this email.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before finishing.",
    "auth/unauthorized-domain": "This website domain is not authorised in Firebase Authentication settings. Add stratocrux-aviation.pages.dev to Authorized domains.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase Authentication.",
    "auth/too-many-requests": "Too many attempts. Please wait a while and try again."
  };
  return messages[code] || error?.message || "Something went wrong. Please try again.";
}
async function initLoginPage() {
  showLoginMode("signin");
  $("tab-signin")?.addEventListener("click", () => showLoginMode("signin"));
  $("tab-signup")?.addEventListener("click", () => showLoginMode("signup"));
  $("auth-form")?.addEventListener("submit", handleAuthForm);
  $("google-signin")?.addEventListener("click", handleGoogleSignIn);
  $("forgot-password")?.addEventListener("click", async () => {
    const email = $("auth-email").value.trim();
    if (!email) return setStatus("auth-status", "Enter your email address first.", "error");
    try { await sendPasswordResetEmail(auth, email); setStatus("auth-status", "Password reset email sent if the account exists.", "success"); }
    catch (error) { setStatus("auth-status", friendlyError(error), "error"); }
  });
  $("resend-verification")?.addEventListener("click", async () => {
    if (!auth.currentUser) return setStatus("auth-status", "Sign in first, then resend verification.", "error");
    try { await sendEmailVerification(auth.currentUser); setStatus("auth-status", "Verification email sent.", "success"); }
    catch (error) { setStatus("auth-status", friendlyError(error), "error"); }
  });
}
function init() {
  if (!configReady) return configWarning();
  if (!RECAPTCHA_ENTERPRISE_SITE_KEY || RECAPTCHA_ENTERPRISE_SITE_KEY.includes("PASTE_")) return appCheckConfigWarning();

  const app = initializeApp(firebaseConfig);
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
    isTokenAutoRefreshEnabled: true
  });

  // Initialize Firebase services only after App Check has been activated.
  auth = getAuth(app);
  db = getFirestore(app);
  initCategoryControls();
  const page = document.body.dataset.page;
  if (page === "login") initLoginPage();
  if (page === "ask") $("ask-form")?.addEventListener("submit", handleAskSubmit);
  if (page === "feed") {
    $("search-input")?.addEventListener("input", renderFeed);
    $("category-filter")?.addEventListener("change", renderFeed);
  }
  onAuthStateChanged(auth, async user => {
    currentUser = user;
    renderAuthNav(user);
    if (user?.emailVerified) {
      try { await ensureProfile(user); } catch (error) { console.warn("Profile setup skipped", error); }
    }
    if (page === "ask") showAskGate(user);
    if (page === "question") {
      const qid = new URLSearchParams(location.search).get("id");
      if (qid && $("question-content")?.classList.contains("hidden") && !window.__questionStarted) {
        window.__questionStarted = true; await loadQuestion();
      } else if (qid && $("answers-section") && !$("answers-section").classList.contains("hidden")) renderAnswerComposer(qid);
    }
    if (page === "feed" && !window.__feedStarted) { window.__feedStarted = true; await loadFeed(); }
    if (page === "login" && user?.emailVerified) show($("verification-panel"), false);
  });
}
init();
