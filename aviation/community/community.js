import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo, deleteUser,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  updateProfile, sendEmailVerification, sendPasswordResetEmail, signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc,
  deleteDoc, query, orderBy, limit, serverTimestamp, runTransaction,
  writeBatch, increment, getCountFromServer
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// Keep the SAME public reCAPTCHA Enterprise site key already registered in Firebase App Check.
// If replacing this file, copy your existing site key into this constant before deploying.
const RECAPTCHA_ENTERPRISE_SITE_KEY = "6LffW08uAAAAAHpPaumR86rIP7eTvLjEwz8bLnc6";
const TERMS_VERSION = "2026-12-26-v3";
const PRIVACY_VERSION = "2026-12-26-v3";

const CATEGORIES = [
  "Principles of Flight", "Meteorology", "Air Navigation", "Aircraft Systems",
  "Flight Operations", "Aviation Regulations", "Aircraft Engineering",
  "Training & Learning", "Other"
];
const POST_TYPES = ["question", "discussion", "field-note", "poll"];
const ROLE_LABELS = {
  student: "Student / aspiring pilot", pilot: "Pilot", instructor: "Instructor",
  engineer: "Aviation engineer", enthusiast: "Aviation enthusiast", other: "Other"
};
const TYPE_LABELS = { question: "Question", discussion: "Discussion", "field-note": "Field Note", poll: "Poll" };
const TYPE_DESCRIPTIONS = {
  question: "Ask a clear question and share what you already understand or have tried.",
  discussion: "Open a topic for thoughtful exchange, different perspectives and experience.",
  "field-note": "Share a useful explanation, observation, diagram description or learning resource.",
  poll: "Ask the community to choose between options. Add two to five concise choices."
};
const $ = id => document.getElementById(id);
const configReady = Object.values(firebaseConfig).every(value => typeof value === "string" && value.trim() && !value.includes("PASTE_"));
let auth = null;
let db = null;
let currentUser = null;
let cachedConversations = [];
let profileCache = new Map();
let activeFeedFilter = "latest";
let currentConversation = null;

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function show(el, yes = true) { if (el) el.classList.toggle("hidden", !yes); }
function setStatus(id, message, kind = "") {
  const el = $(id); if (!el) return;
  el.textContent = message;
  el.className = (el.className.split(" ").filter(c => !["error", "success"].includes(c)).join(" ") + (kind ? ` ${kind}` : "")).trim();
}
function toast(message, kind = "") {
  const existing = $("sc-toast"); existing?.remove();
  const node = document.createElement("div"); node.id = "sc-toast"; node.className = `toast ${kind}`; node.textContent = message;
  document.body.appendChild(node); window.setTimeout(() => node.remove(), 4200);
}
function dateValue(timestamp) {
  if (!timestamp) return 0;
  if (typeof timestamp.toMillis === "function") return timestamp.toMillis();
  if (typeof timestamp.toDate === "function") return timestamp.toDate().getTime();
  const parsed = new Date(timestamp).getTime(); return Number.isFinite(parsed) ? parsed : 0;
}
function dateLabel(timestamp) {
  const value = dateValue(timestamp);
  if (!value) return "JUST NOW";
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }).toUpperCase();
}
function initials(name = "Member") { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase(); }
function roleLabel(role) { return ROLE_LABELS[role] || "Community member"; }
function postType(item) { return POST_TYPES.includes(item?.type) ? item.type : "question"; }
function replyCount(item) { return Number.isInteger(item?.replyCount) ? item.replyCount : null; }
function safeNext() {
  const raw = new URLSearchParams(location.search).get("next") || "index.html";
  const candidate = new URL(raw, location.href);
  return candidate.origin === location.origin && candidate.pathname.includes("/community/") ? candidate.href : new URL("index.html", location.href).href;
}
function loginUrl(next = location.href) { return `login.html?next=${encodeURIComponent(next)}`; }
function renderAuthNav(user) {
  const link = $("auth-nav");
  const profileLink = $("profile-nav");
  if (profileLink) {
    show(profileLink, Boolean(user));
    profileLink.href = "my-profile.html";
  }
  if (!link) return;
  if (user) {
    link.textContent = "SIGN OUT"; link.href = "#signout";
    link.onclick = async event => { event.preventDefault(); try { await signOut(auth); location.href = "index.html"; } catch (error) { toast(friendlyError(error), "error"); } };
  } else { link.textContent = "SIGN IN"; link.href = loginUrl(location.href); link.onclick = null; }
}
function showSetupWarning(message) {
  for (const id of ["feed-status", "conversation-status", "composer-gate", "auth-status", "members-status", "member-status", "my-profile-status"]) {
    const el = $(id); if (el) { el.textContent = message; show(el, true); }
  }
  for (const id of ["conversation-list", "conversation-form", "conversation-content", "replies-section", "auth-form", "google-auth-wrap", "members-list", "member-profile", "my-profile-panel", "my-profile-gate"]) show($(id), false);
}
async function getProfile(uid) {
  if (!uid) return { displayName: "Community member", role: "other", bio: "" };
  if (profileCache.has(uid)) return profileCache.get(uid);
  try {
    const snap = await getDoc(doc(db, "profiles", uid));
    const profile = snap.exists() ? snap.data() : { displayName: "Community member", role: "other", bio: "" };
    profileCache.set(uid, profile); return profile;
  } catch (error) {
    console.warn("Profile lookup failed", error);
    return { displayName: "Community member", role: "other", bio: "" };
  }
}
async function ensureProfile(user, role = "enthusiast") {
  if (!user || !user.emailVerified) return;
  const profileRef = doc(db, "profiles", user.uid);
  await runTransaction(db, async transaction => {
    const profileSnap = await transaction.get(profileRef);
    if (profileSnap.exists()) return;
    const displayName = (user.displayName || (user.email || "Aviation member").split("@")[0]).slice(0, 60);
    transaction.set(profileRef, {
      displayName: displayName.length >= 2 ? displayName : "Aviation member",
      role: ROLE_LABELS[role] ? role : "enthusiast",
      bio: "", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
  });
  profileCache.delete(user.uid);
}
function categoryOptions(select) {
  if (!select) return;
  CATEGORIES.forEach(category => {
    if (![...select.options].some(option => option.value === category)) select.add(new Option(category, category));
  });
}
function configWarning() {
  showSetupWarning("Community setup is incomplete. Check aviation/community/firebase-config.js and make sure the Firebase web app configuration is present.");
}
function appCheckWarning() {
  showSetupWarning("Community security setup is incomplete. Add the existing registered reCAPTCHA Enterprise site key to community.js.");
}

// --------------------------- PUBLIC CONVERSATION FEED ---------------------------
async function loadFeed() {
  setStatus("feed-status", "Loading the latest conversations…");
  try {
    const snapshot = await getDocs(query(collection(db, "questions"), orderBy("createdAt", "desc"), limit(50)));
    cachedConversations = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    await renderFeed();
    setStatus("feed-status", cachedConversations.length ? `${cachedConversations.length} RECENT CONVERSATIONS LOADED` : "THE HANGAR IS QUIET — START THE FIRST CONVERSATION.");
  } catch (error) {
    console.error("Feed load failed", error);
    setStatus("feed-status", friendlyError(error), "error");
  }
}
async function renderFeed() {
  const list = $("conversation-list"); if (!list) return;
  const search = ($("search-input")?.value || "").trim().toLowerCase();
  const category = $("category-filter")?.value || "all";
  const type = $("type-filter")?.value || "all";
  let items = cachedConversations.filter(item => {
    const itemType = postType(item);
    const haystack = `${item.title || ""} ${item.body || ""} ${(item.tags || []).join(" ")} ${item.category || ""}`.toLowerCase();
    if (category !== "all" && item.category !== category) return false;
    if (type !== "all" && itemType !== type) return false;
    if (search && !haystack.includes(search)) return false;
    if (activeFeedFilter === "unanswered" && !(itemType === "question" && replyCount(item) === 0 && item.status !== "resolved")) return false;
    if (activeFeedFilter === "resolved" && item.status !== "resolved") return false;
    return true;
  });
  if (activeFeedFilter === "trending") {
    items.sort((a, b) => (replyCount(b) ?? 0) - (replyCount(a) ?? 0) || dateValue(b.updatedAt || b.createdAt) - dateValue(a.updatedAt || a.createdAt));
  } else {
    items.sort((a, b) => dateValue(b.createdAt) - dateValue(a.createdAt));
  }
  list.innerHTML = "";
  const uniqueAuthors = [...new Set(items.map(item => item.authorId).filter(Boolean))];
  await Promise.all(uniqueAuthors.map(uid => getProfile(uid)));
  for (const item of items) {
    const profile = profileCache.get(item.authorId) || { displayName: "Community member", role: "other" };
    const typeName = TYPE_LABELS[postType(item)];
    const tags = Array.isArray(item.tags) ? item.tags.slice(0, 4) : [];
    const status = item.status === "resolved" ? '<span class="status-badge resolved">RESOLVED</span>' : "";
    const card = document.createElement("article"); card.className = "conversation-card";
    card.innerHTML = `
      <div class="card-top"><div class="action-cluster"><span class="type-badge ${escapeHTML(postType(item))}">${escapeHTML(typeName)}</span>${status}</div><span class="card-date">${dateLabel(item.createdAt)}</span></div>
      <a class="card-title-link" href="conversation.html?id=${encodeURIComponent(item.id)}"><h3>${escapeHTML(item.title || "Untitled conversation")}</h3></a>
      <p class="excerpt">${escapeHTML((item.body || "").slice(0, 250))}${(item.body || "").length > 250 ? "…" : ""}</p>
      <div class="card-bottom"><span class="card-author"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span><a href="member.html?uid=${encodeURIComponent(item.authorId || "")}">${escapeHTML(profile.displayName || "Community member")}</a><span>· ${escapeHTML(roleLabel(profile.role).toUpperCase())} (SELF-DESCRIBED)</span></span><span class="card-metadata"><span class="card-category">${escapeHTML(item.category || "AVIATION")}</span><span>↳ ${replyCount(item) === null ? "OPEN DISCUSSION" : `${replyCount(item)} REPLIES`}</span><span class="tag-list">${tags.map(tag => `<span class="tag-pill">${escapeHTML(tag)}</span>`).join("")}</span></span></div>`;
    list.appendChild(card);
  }
  show($("empty-state"), items.length === 0);
  if ($("result-count")) $("result-count").textContent = `${items.length} CONVERSATION${items.length === 1 ? "" : "S"} SHOWN`;
  document.querySelectorAll(".feed-tab").forEach(button => button.classList.toggle("active", button.dataset.filter === activeFeedFilter));
  document.querySelectorAll(".topic-link").forEach(button => button.classList.toggle("active", button.dataset.category === category));
}
function initFeedPage() {
  categoryOptions($("category-filter"));
  const openComposer = () => {
    showComposerGate(currentUser);
    $("inline-composer-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      const target = currentUser?.emailVerified ? $("conversation-title") : $("composer-gate")?.querySelector("a, button");
      target?.focus();
    }, 250);
  };
  document.querySelectorAll("[data-open-inline-composer]").forEach(button => button.addEventListener("click", openComposer));
  $("conversation-type")?.addEventListener("change", updateComposerType);
  $("conversation-form")?.addEventListener("submit", handleConversationSubmit);
  $("search-input")?.addEventListener("input", renderFeed);
  $("category-filter")?.addEventListener("change", renderFeed);
  $("type-filter")?.addEventListener("change", renderFeed);
  document.querySelectorAll(".feed-tab").forEach(button => button.addEventListener("click", () => { activeFeedFilter = button.dataset.filter; renderFeed(); }));
  document.querySelectorAll(".topic-link").forEach(button => button.addEventListener("click", () => {
    const select = $("category-filter");
    if (select) select.value = select.value === button.dataset.category ? "all" : button.dataset.category;
    renderFeed(); $("conversation-board")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  showComposerGate(currentUser);
  if (location.hash === "#inline-composer-panel") openComposer();
  loadFeed();
}

// --------------------------- CREATE CONVERSATIONS ---------------------------
function updateComposerType() {
  const type = $("conversation-type")?.value || "question";
  if ($("type-description")) $("type-description").textContent = TYPE_DESCRIPTIONS[type] || TYPE_DESCRIPTIONS.question;
  show($("poll-options-wrap"), type === "poll");
  if ($("conversation-title")) {
    const placeholders = {
      question: "e.g. Why does lift decrease beyond the critical angle of attack?",
      discussion: "e.g. What makes a strong aviation learning environment?",
      "field-note": "e.g. A simple way to remember the relationship between QNH and altitude",
      poll: "e.g. Which aviation subject did you find most challenging?"
    };
    $("conversation-title").placeholder = placeholders[type] || placeholders.question;
  }
}
function showComposerGate(user) {
  const gate = $("composer-gate"), form = $("conversation-form"); if (!gate || !form) return;
  show(form, false); show(gate, true);
  if (!user) {
    const returnUrl = new URL(location.href);
    if (document.body.dataset.page === "feed") returnUrl.hash = "inline-composer-panel";
    gate.innerHTML = `<h3>Join the conversation</h3><p>Browse The Hangar freely. Sign in with Google or email to start a conversation and contribute to the community.</p><a class="button" href="${escapeHTML(loginUrl(returnUrl.href))}">SIGN IN / CREATE ACCOUNT ↗</a>`;
  } else if (!user.emailVerified) {
    gate.innerHTML = `<h3>Verify your email to contribute</h3><p>We ask members to verify their email address before publishing. Check your inbox or resend the verification link below.</p><button class="button" id="resend-composer-verification" type="button">RESEND VERIFICATION</button><span class="inline-status" id="composer-gate-status"></span>`;
    $("resend-composer-verification")?.addEventListener("click", async () => {
      try { await sendEmailVerification(user); setStatus("composer-gate-status", "Verification email sent.", "success"); }
      catch (error) { setStatus("composer-gate-status", friendlyError(error), "error"); }
    });
  } else { show(gate, false); show(form, true); }
}
async function handleConversationSubmit(event) {
  event.preventDefault();
  if (!currentUser || !currentUser.emailVerified) return showComposerGate(currentUser);
  const button = $("publish-conversation"); if (button) button.disabled = true;
  setStatus("composer-status", "Publishing your conversation…");
  const type = $("conversation-type").value;
  const title = $("conversation-title").value.trim();
  const body = $("conversation-body").value.trim();
  const category = $("conversation-category").value;
  const tags = $("conversation-tags").value.split(",").map(item => item.trim().toLowerCase().replace(/[^a-z0-9 -]/g, "")).filter(Boolean).slice(0, 5);
  const pollOptions = [1, 2, 3, 4, 5].map(n => $(`poll-option-${n}`)?.value.trim() || "").filter(Boolean);
  if (!POST_TYPES.includes(type)) { setStatus("composer-status", "Choose a valid conversation format.", "error"); if (button) button.disabled = false; return; }
  if (title.length < 12 || body.length < 30) { setStatus("composer-status", "Add a title of at least 12 characters and a post of at least 30 characters.", "error"); if (button) button.disabled = false; return; }
  if (type === "poll" && (pollOptions.length < 2 || pollOptions.length > 5)) { setStatus("composer-status", "A poll needs between two and five non-empty options.", "error"); if (button) button.disabled = false; return; }
  const payload = {
    type, title, body, category, tags, authorId: currentUser.uid,
    status: "open", replyCount: 0, acceptedAnswerId: null, lastReplyId: null,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  };
  if (type === "poll") payload.pollOptions = pollOptions;
  try {
    let reference;
    if (type === "poll") {
      reference = doc(collection(db, "questions"));
      const batch = writeBatch(db);
      batch.set(reference, payload);
      pollOptions.forEach((_, index) => {
        batch.set(doc(db, "questions", reference.id, "pollResults", String(index)), {
          optionIndex: index, count: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
    } else {
      reference = await addDoc(collection(db, "questions"), payload);
    }
    if (document.body.dataset.page === "feed") {
      const form = $("conversation-form");
      form?.reset();
      if ($("publish-conversation")) $("publish-conversation").disabled = false;
      updateComposerType();
      setStatus("composer-status", "Published. Your conversation is now in the feed.", "success");
      activeFeedFilter = "latest";
      if ($("search-input")) $("search-input").value = "";
      if ($("category-filter")) $("category-filter").value = "all";
      if ($("type-filter")) $("type-filter").value = "all";
      await loadFeed();
      toast("Your conversation has been published.", "success");
    } else {
      location.href = `conversation.html?id=${encodeURIComponent(reference.id)}`;
    }
  } catch (error) {
    setStatus("composer-status", friendlyError(error), "error"); if (button) button.disabled = false;
  }
}
function initComposerPage() {
  showComposerGate(currentUser);
  $("conversation-type")?.addEventListener("change", updateComposerType);
  $("conversation-form")?.addEventListener("submit", handleConversationSubmit);
  updateComposerType();
}

// --------------------------- CONVERSATION DETAIL / REPLIES ---------------------------
async function loadConversation() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id) return setStatus("conversation-status", "This conversation link is missing its ID.", "error");
  try {
    const snap = await getDoc(doc(db, "questions", id));
    if (!snap.exists()) return setStatus("conversation-status", "This conversation could not be found. It may have been removed.", "error");
    currentConversation = { id, ...snap.data() };
    await renderConversation(currentConversation);
    await loadReplies(id);
  } catch (error) {
    console.error("Conversation load failed", error); setStatus("conversation-status", friendlyError(error), "error");
  }
}
async function renderConversation(item) {
  const type = postType(item);
  const profile = await getProfile(item.authorId);
  const container = $("conversation-content");
  document.title = `${item.title || "Conversation"} | The Hangar | StratoCrux Aviation`;
  const resolved = item.status === "resolved";
  container.innerHTML = `
    <div class="card-top"><div class="action-cluster"><span class="type-badge ${escapeHTML(type)}">${escapeHTML(TYPE_LABELS[type])}</span>${resolved ? '<span class="status-pill">RESOLVED</span>' : ""}</div><span class="card-date">${dateLabel(item.createdAt)}</span></div>
    <h1>${escapeHTML(item.title || "Untitled conversation")}</h1>
    <div class="detail-meta"><span>${escapeHTML(item.category || "AVIATION")}</span><span>${(item.tags || []).length ? (item.tags || []).map(escapeHTML).join(" · ") : "NO TAGS"}</span><span>${replyCount(item) === null ? "REPLIES BELOW" : `${replyCount(item)} REPLIES`}</span></div>
    <div class="conversation-body">${escapeHTML(item.body || "")}</div>
    <div class="detail-author"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span><div><a class="profile-link" href="member.html?uid=${encodeURIComponent(item.authorId || "")}"><strong>${escapeHTML(profile.displayName || "Community member")}</strong></a><small>SELF-DESCRIBED ${escapeHTML(roleLabel(profile.role).toUpperCase())} · MEMBER PROFILE</small></div></div>
    <div class="detail-actions"><div class="action-cluster"><button class="subtle-button" type="button" id="conversation-vote">♡ <span id="conversation-vote-count">…</span> HELPFUL</button><button class="report-button" id="report-conversation" type="button">REPORT</button></div>${item.authorId === currentUser?.uid && type === "question" ? `<div class="action-cluster">${resolved ? '<button class="subtle-button" id="reopen-conversation" type="button">REOPEN QUESTION</button>' : ""}</div>` : ""}</div>`;
  show(container, true); show($("conversation-status"), false); show($("replies-section"), true);
  $("report-conversation")?.addEventListener("click", () => reportContent("question", item.id));
  $("conversation-vote")?.addEventListener("click", () => toggleVote("questions", item.id, "conversation-vote", "conversation-vote-count"));
  $("reopen-conversation")?.addEventListener("click", async () => {
    try { await updateDoc(doc(db, "questions", item.id), { status: "open", acceptedAnswerId: null, updatedAt: serverTimestamp() }); toast("Question reopened."); await loadConversation(); }
    catch (error) { toast(friendlyError(error), "error"); }
  });
  await refreshVoteButton("questions", item.id, "conversation-vote", "conversation-vote-count");
  if (type === "poll") await renderPoll(item);
}
async function refreshVoteButton(parentCollection, parentId, buttonId, countId) {
  const button = $(buttonId); if (!button) return;
  const voteCollection = collection(db, parentCollection, parentId, "votes");
  try {
    const countSnap = await getCountFromServer(voteCollection);
    if ($(countId)) $(countId).textContent = String(countSnap.data().count || 0);
    if (currentUser) {
      const ownVote = await getDoc(doc(db, parentCollection, parentId, "votes", currentUser.uid));
      button.classList.toggle("voted", ownVote.exists());
      button.dataset.voted = ownVote.exists() ? "true" : "false";
    } else button.dataset.voted = "false";
  } catch (error) { console.warn("Vote count unavailable", error); if ($(countId)) $(countId).textContent = "0"; }
}
async function toggleVote(parentCollection, parentId, buttonId, countId) {
  if (!currentUser || !currentUser.emailVerified) return location.href = loginUrl(location.href);
  const voteRef = doc(db, parentCollection, parentId, "votes", currentUser.uid);
  const button = $(buttonId); if (button) button.disabled = true;
  try {
    const existing = await getDoc(voteRef);
    if (existing.exists()) await deleteDoc(voteRef);
    else await setDoc(voteRef, { userId: currentUser.uid, createdAt: serverTimestamp() });
    await refreshVoteButton(parentCollection, parentId, buttonId, countId);
  } catch (error) { toast(friendlyError(error), "error"); }
  finally { if (button) button.disabled = false; }
}
async function renderPoll(item) {
  const section = $("poll-section"); if (!section) return;
  const options = Array.isArray(item.pollOptions) ? item.pollOptions.slice(0, 5) : [];
  if (options.length < 2) { section.innerHTML = "<p>This poll has invalid or incomplete options.</p>"; show(section, true); return; }
  let resultDocs = [];
  try { const snapshot = await getDocs(collection(db, "questions", item.id, "pollResults")); resultDocs = snapshot.docs.map(itemDoc => itemDoc.data()); }
  catch (error) { console.warn("Poll results unavailable", error); }
  const counts = options.map((_, index) => resultDocs.find(result => result.optionIndex === index)?.count || 0);
  const total = counts.reduce((sum, count) => sum + count, 0);
  let ownVote = null;
  if (currentUser?.emailVerified) {
    try { const ownSnap = await getDoc(doc(db, "questions", item.id, "pollVotes", currentUser.uid)); if (ownSnap.exists()) ownVote = ownSnap.data().optionIndex; }
    catch (error) { console.warn("Current poll vote unavailable", error); }
  }
  const resultsHTML = options.map((option, index) => {
    const percent = total ? Math.round(counts[index] / total * 100) : 0;
    return `<div class="poll-option-result"><div class="poll-option-label"><span>${escapeHTML(option)}</span><strong>${counts[index]} · ${percent}%</strong></div><div class="poll-bar"><span style="width:${percent}%"></span></div></div>`;
  }).join("");
  const controlsHTML = ownVote !== null
    ? `<p class="poll-foot">YOUR VOTE IS RECORDED · ${total} TOTAL VOTE${total === 1 ? "" : "S"}</p>`
    : currentUser?.emailVerified
      ? `<form id="poll-vote-form" class="poll-vote-form">${options.map((option, index) => `<label class="poll-option"><input type="radio" name="poll-choice" value="${index}" required><span>${escapeHTML(option)}</span></label>`).join("")}<button class="button button-small" type="submit">SUBMIT VOTE ↗</button></form><p class="poll-foot">${total} VOTE${total === 1 ? "" : "S"} · ONE VOTE PER MEMBER</p>`
      : `<p class="poll-foot">${total} VOTE${total === 1 ? "" : "S"} · <a href="${escapeHTML(loginUrl(location.href))}">SIGN IN WITH A VERIFIED ACCOUNT TO VOTE</a></p>`;
  section.innerHTML = `<h3>Community poll</h3><div class="poll-results">${resultsHTML}</div>${controlsHTML}`;
  show(section, true);
  $("poll-vote-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const selected = new FormData(event.currentTarget).get("poll-choice");
    if (selected === null || !currentUser?.emailVerified) return;
    const button = event.currentTarget.querySelector("button"); button.disabled = true;
    try {
      const batch = writeBatch(db);
      const voteRef = doc(db, "questions", item.id, "pollVotes", currentUser.uid);
      const resultRef = doc(db, "questions", item.id, "pollResults", String(Number(selected)));
      batch.set(voteRef, { userId: currentUser.uid, optionIndex: Number(selected), resultId: String(Number(selected)), createdAt: serverTimestamp() });
      batch.update(resultRef, { count: increment(1), updatedAt: serverTimestamp() });
      await batch.commit();
      toast("Your vote has been recorded."); await renderPoll(item);
    } catch (error) { toast(friendlyError(error), "error"); button.disabled = false; }
  });
}
async function loadReplies(conversationId) {
  const list = $("replies-list"); if (!list) return;
  try {
    const snapshot = await getDocs(query(collection(db, "questions", conversationId, "answers"), orderBy("createdAt", "asc"), limit(100)));
    if ($("reply-count")) $("reply-count").textContent = `${snapshot.size} REPL${snapshot.size === 1 ? "Y" : "IES"}`;
    list.innerHTML = "";
    if (snapshot.empty) list.innerHTML = `<div class="no-replies">No replies yet. If you can add context, explain a concept or share a useful reference, start the conversation here.</div>`;
    const uniqueAuthors = [...new Set(snapshot.docs.map(item => item.data().authorId).filter(Boolean))];
    await Promise.all(uniqueAuthors.map(uid => getProfile(uid)));
    for (const answerDoc of snapshot.docs) {
      const answer = { id: answerDoc.id, ...answerDoc.data() };
      const profile = profileCache.get(answer.authorId) || { displayName: "Community member", role: "other" };
      const accepted = currentConversation?.acceptedAnswerId === answer.id;
      const card = document.createElement("article"); card.className = `reply-card${accepted ? " accepted" : ""}`;
      card.innerHTML = `<div class="reply-head"><span class="reply-author"><span class="avatar">${escapeHTML(initials(profile.displayName))}</span><span><strong><a href="member.html?uid=${encodeURIComponent(answer.authorId || "")}">${escapeHTML(profile.displayName || "Community member")}</a></strong><small>SELF-DESCRIBED ${escapeHTML(roleLabel(profile.role).toUpperCase())} · ${dateLabel(answer.createdAt)}</small></span></span><button class="report-button" type="button" data-report-answer="${escapeHTML(answer.id)}">REPORT</button></div><p class="reply-body">${escapeHTML(answer.body || "")}</p>${accepted ? '<span class="accepted-label">✓ ACCEPTED ANSWER</span>' : ""}${currentUser?.uid === currentConversation?.authorId && postType(currentConversation) === "question" && !accepted ? `<div class="detail-actions"><button class="subtle-button" type="button" data-accept-answer="${escapeHTML(answer.id)}">MARK AS ACCEPTED ANSWER</button></div>` : ""}`;
      card.querySelector("[data-report-answer]")?.addEventListener("click", () => reportContent("answer", answer.id));
      card.querySelector("[data-accept-answer]")?.addEventListener("click", () => acceptAnswer(answer.id));
      list.appendChild(card);
    }
  } catch (error) { list.innerHTML = `<div class="no-replies">${escapeHTML(friendlyError(error))}</div>`; }
  renderReplyComposer(conversationId);
}
async function acceptAnswer(answerId) {
  if (!currentUser || currentUser.uid !== currentConversation?.authorId) return;
  try {
    await updateDoc(doc(db, "questions", currentConversation.id), { status: "resolved", acceptedAnswerId: answerId, updatedAt: serverTimestamp() });
    toast("Accepted answer saved. This question is now resolved.");
    await loadConversation();
  } catch (error) { toast(friendlyError(error), "error"); }
}
function renderReplyComposer(conversationId) {
  const box = $("reply-composer"); if (!box) return;
  if (!currentUser) {
    box.innerHTML = `<h3>Add your perspective</h3><p>Reading is open to everyone. Sign in when you're ready to contribute.</p><a class="button" href="${escapeHTML(loginUrl(location.href))}">SIGN IN TO REPLY ↗</a>`;
  } else if (!currentUser.emailVerified) {
    box.innerHTML = `<h3>Verify your email to reply</h3><p>Posting is available to verified members. Check your inbox or resend the verification email.</p><button class="button button-small" id="resend-reply-verification" type="button">RESEND VERIFICATION</button><span id="reply-status" class="inline-status"></span>`;
    $("resend-reply-verification")?.addEventListener("click", async () => {
      try { await sendEmailVerification(currentUser); setStatus("reply-status", "Verification email sent.", "success"); }
      catch (error) { setStatus("reply-status", friendlyError(error), "error"); }
    });
  } else if (currentConversation?.status === "resolved" && postType(currentConversation) === "question") {
    box.innerHTML = `<h3>This question is resolved</h3><p>The author has marked an answer as accepted. You can still read the discussion and explore related conversations.</p>`;
  } else {
    const label = postType(currentConversation) === "question" ? "Share your answer" : "Add to the conversation";
    box.innerHTML = `<h3>${label}</h3><form id="reply-form"><textarea id="reply-body" minlength="20" maxlength="5000" required placeholder="Share your reasoning, perspective or explanation. Add references where useful."></textarea><div class="form-actions"><button class="button button-small" id="submit-reply" type="submit">POST REPLY ↗</button><span id="reply-status" class="inline-status" role="status"></span></div></form>`;
    $("reply-form").addEventListener("submit", async event => {
      event.preventDefault();
      if (!currentUser?.emailVerified) return;
      const body = $("reply-body").value.trim();
      if (body.length < 20) return setStatus("reply-status", "Please write at least 20 characters.", "error");
      const button = $("submit-reply"); button.disabled = true; setStatus("reply-status", "Posting reply…");
      try {
        const parentRef = doc(db, "questions", conversationId);
        const answerRef = doc(collection(db, "questions", conversationId, "answers"));
        const batch = writeBatch(db);
        batch.set(answerRef, { body, authorId: currentUser.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        batch.update(parentRef, { replyCount: increment(1), lastReplyId: answerRef.id, updatedAt: serverTimestamp() });
        await batch.commit();
        toast("Your reply has been posted."); await loadConversation();
      } catch (error) { setStatus("reply-status", friendlyError(error), "error"); button.disabled = false; }
    });
  }
}

// --------------------------- REPORTING ---------------------------
function reportContent(targetType, targetId) {
  if (!currentUser || !currentUser.emailVerified) { toast("Sign in with a verified account before submitting a report.", "error"); return; }
  $("report-modal")?.remove();
  const overlay = document.createElement("div"); overlay.id = "report-modal"; overlay.className = "modal-backdrop";
  overlay.innerHTML = `<section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="report-title"><h2 id="report-title">Report this ${targetType === "answer" ? "reply" : "conversation"}</h2><p>Tell the moderators what needs attention. Reports are private and are not visible to other members.</p><form id="report-form"><label class="field-label" for="report-reason">Reason</label><select id="report-reason" required><option value="spam">Spam</option><option value="harassment">Harassment or abuse</option><option value="misinformation">Potential misinformation</option><option value="unsafe-advice">Unsafe aviation advice</option><option value="other">Other</option></select><label class="field-label" for="report-details">Additional context <span>Optional · 1,000 characters</span></label><textarea id="report-details" maxlength="1000" placeholder="Add context that will help moderators review this report."></textarea><div class="form-actions"><button class="button button-small" type="submit">SUBMIT REPORT</button><button class="subtle-button" id="cancel-report" type="button">CANCEL</button><span id="report-status" class="inline-status"></span></div></form></section>`;
  document.body.appendChild(overlay);
  overlay.addEventListener("click", event => { if (event.target === overlay) overlay.remove(); });
  $("cancel-report")?.addEventListener("click", () => overlay.remove());
  $("report-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true;
    try {
      await addDoc(collection(db, "reports"), {
        reporterId: currentUser.uid, targetType, targetId,
        reason: $("report-reason").value,
        details: ($("report-details").value || "").trim().slice(0, 1000),
        createdAt: serverTimestamp()
      });
      overlay.remove(); toast("Thank you. Your report has been submitted for review.");
    } catch (error) { setStatus("report-status", friendlyError(error), "error"); button.disabled = false; }
  });
}

// --------------------------- MEMBER DIRECTORY ---------------------------
let cachedMembers = [];
async function loadMembers() {
  setStatus("members-status", "Loading community members…");
  try {
    const snapshot = await getDocs(query(collection(db, "profiles"), orderBy("createdAt", "desc"), limit(60)));
    cachedMembers = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderMembers();
    setStatus("members-status", `${cachedMembers.length} MEMBER PROFILE${cachedMembers.length === 1 ? "" : "S"} · PUBLIC PROFILES`);
  } catch (error) { setStatus("members-status", friendlyError(error), "error"); }
}
function renderMembers() {
  const list = $("members-list"); if (!list) return;
  const term = ($("member-search")?.value || "").trim().toLowerCase();
  const filtered = cachedMembers.filter(member => `${member.displayName || ""} ${member.role || ""} ${member.bio || ""}`.toLowerCase().includes(term));
  list.innerHTML = filtered.map(member => `<a class="member-card" href="member.html?uid=${encodeURIComponent(member.id)}"><div class="member-card-top"><span class="avatar">${escapeHTML(initials(member.displayName || "Member"))}</span><span><h3>${escapeHTML(member.displayName || "Community member")}</h3><small>SELF-DESCRIBED · ${escapeHTML(roleLabel(member.role).toUpperCase())}</small></span></div><p>${escapeHTML(member.bio || "A member of the StratoCrux Aviation community.")}</p></a>`).join("");
  show($("members-empty"), filtered.length === 0);
}
async function loadMember() {
  const uid = new URLSearchParams(location.search).get("uid");
  if (!uid) return setStatus("member-status", "This member profile link is missing its ID.", "error");
  try {
    const profile = await getDoc(doc(db, "profiles", uid));
    if (!profile.exists()) return setStatus("member-status", "This member profile could not be found.", "error");
    const data = profile.data();
    const isOwner = currentUser?.uid === uid && currentUser?.emailVerified;
    document.title = `${data.displayName || "Member"} | The Hangar`;
    const editPanel = isOwner ? `
      <div class="profile-edit-wrap">
        <button class="subtle-button" id="edit-profile-toggle" type="button">EDIT MY PROFILE</button>
        <form id="profile-edit-form" class="profile-edit-form hidden">
          <label class="field-label" for="profile-display-name">Display name <span>2–60 characters</span></label>
          <input id="profile-display-name" minlength="2" maxlength="60" required value="${escapeHTML(data.displayName || "")}">
          <label class="field-label" for="profile-role">Your role <span>Self-described</span></label>
          <select id="profile-role">
            ${Object.entries(ROLE_LABELS).map(([value, label]) => `<option value="${value}" ${data.role === value ? "selected" : ""}>${escapeHTML(label)}</option>`).join("")}
          </select>
          <label class="field-label" for="profile-bio">About you <span>Up to 280 characters</span></label>
          <textarea id="profile-bio" maxlength="280" rows="4" placeholder="Share what you are learning or interested in.">${escapeHTML(data.bio || "")}</textarea>
          <div class="form-actions"><button class="button button-small" id="save-profile" type="submit">SAVE PROFILE ↗</button><button class="subtle-button" id="cancel-profile-edit" type="button">CANCEL</button><span id="profile-edit-status" class="inline-status" role="status"></span></div>
        </form>
      </div>` : "";
    $("member-profile").innerHTML = `<div class="profile-hero"><span class="avatar">${escapeHTML(initials(data.displayName || "Member"))}</span><div><h1>${escapeHTML(data.displayName || "Community member")}</h1><div class="profile-role">SELF-DESCRIBED · ${escapeHTML(roleLabel(data.role).toUpperCase())}</div></div></div><p class="profile-bio">${escapeHTML(data.bio || "This member has not added a bio yet.")}</p><div class="profile-meta">MEMBER SINCE ${dateLabel(data.createdAt)} · STRATOCRUX AVIATION</div>${editPanel}`;
    show($("member-profile"), true); show($("member-status"), false);
    $("edit-profile-toggle")?.addEventListener("click", () => show($("profile-edit-form"), true));
    $("cancel-profile-edit")?.addEventListener("click", () => show($("profile-edit-form"), false));
    $("profile-edit-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      if (!currentUser?.emailVerified || currentUser.uid !== uid) return toast("Only the verified profile owner can edit this profile.", "error");
      const displayName = $("profile-display-name").value.trim();
      const role = $("profile-role").value;
      const bio = $("profile-bio").value.trim();
      if (displayName.length < 2 || displayName.length > 60 || bio.length > 280 || !ROLE_LABELS[role]) return setStatus("profile-edit-status", "Check the display name, role and bio length.", "error");
      const button = $("save-profile"); button.disabled = true; setStatus("profile-edit-status", "Saving profile…");
      try {
        await updateDoc(doc(db, "profiles", uid), { displayName, role, bio, updatedAt: serverTimestamp() });
        try { await updateProfile(currentUser, { displayName }); } catch (authError) { console.warn("Auth display name did not update; public profile is saved.", authError); }
        profileCache.delete(uid);
        toast("Your profile has been updated.");
        await loadMember();
      } catch (error) { setStatus("profile-edit-status", friendlyError(error), "error"); button.disabled = false; }
    });
  } catch (error) { setStatus("member-status", friendlyError(error), "error"); }
}

// --------------------------- SIGNED-IN MEMBER PROFILE ---------------------------
async function loadMyProfile() {
  const status = $("my-profile-status"), gate = $("my-profile-gate"), panel = $("my-profile-panel");
  if (!gate || !panel) return;
  show(panel, false); show(gate, false);
  if (!currentUser) {
    show(gate, true);
    gate.innerHTML = `<h3>Sign in to manage your profile</h3><p>Your StratoCrux profile lets other aviation community members recognise your interests and contributions. Sign in to view and edit your details.</p><a class="button" href="${escapeHTML(loginUrl(location.href))}">SIGN IN / CREATE ACCOUNT ↗</a>`;
    setStatus("my-profile-status", "Sign in to view your profile.");
    return;
  }
  if (!currentUser.emailVerified) {
    show(gate, true);
    gate.innerHTML = `<h3>Verify your email to manage your profile</h3><p>Please verify your email address before editing your public community details.</p><button class="button" id="resend-my-profile-verification" type="button">RESEND VERIFICATION</button><span class="inline-status" id="my-profile-gate-status"></span>`;
    $("resend-my-profile-verification")?.addEventListener("click", async () => {
      try { await sendEmailVerification(currentUser); setStatus("my-profile-gate-status", "Verification email sent.", "success"); }
      catch (error) { setStatus("my-profile-gate-status", friendlyError(error), "error"); }
    });
    setStatus("my-profile-status", "Email verification required.");
    return;
  }
  try {
    await ensureProfile(currentUser);
    const snapshot = await getDoc(doc(db, "profiles", currentUser.uid));
    if (!snapshot.exists()) throw new Error("Your profile could not be loaded. Please sign out and back in.");
    const data = snapshot.data();
    panel.innerHTML = `
      <div class="my-profile-overview">
        <div class="profile-hero"><span class="avatar">${escapeHTML(initials(data.displayName || "Member"))}</span><div><p class="eyebrow">YOUR PUBLIC PROFILE</p><h2>${escapeHTML(data.displayName || "Community member")}</h2><div class="profile-role">SELF-DESCRIBED · ${escapeHTML(roleLabel(data.role).toUpperCase())}</div></div></div>
        <p class="profile-bio">${escapeHTML(data.bio || "Add a short introduction so other members can learn a little about you.")}</p>
        <div class="profile-meta">MEMBER SINCE ${dateLabel(data.createdAt)} · STRATOCRUX AVIATION</div>
        <div class="profile-private-meta"><span>ACCOUNT EMAIL</span><strong>${escapeHTML(currentUser.email || "Not available")}</strong><small>This email is private and is not displayed on your public profile.</small></div>
      </div>
      <form id="my-profile-edit-form" class="profile-edit-form my-profile-edit-form">
        <div class="profile-form-heading"><p class="eyebrow">PROFILE SETTINGS</p><h3>Edit your <em>details.</em></h3><p>These details appear on your public member profile. Your email address stays private.</p></div>
        <label class="field-label" for="my-profile-display-name">Display name <span>2–60 characters</span></label>
        <input id="my-profile-display-name" minlength="2" maxlength="60" required value="${escapeHTML(data.displayName || "")}">
        <label class="field-label" for="my-profile-role">Your role <span>Self-described</span></label>
        <select id="my-profile-role">${Object.entries(ROLE_LABELS).map(([value, label]) => `<option value="${value}" ${data.role === value ? "selected" : ""}>${escapeHTML(label)}</option>`).join("")}</select>
        <label class="field-label" for="my-profile-bio">About you <span>Up to 280 characters</span></label>
        <textarea id="my-profile-bio" maxlength="280" rows="4" placeholder="What are you learning, interested in or happy to discuss?">${escapeHTML(data.bio || "")}</textarea>
        <div class="form-actions"><button class="button button-small" id="save-my-profile" type="submit">SAVE PROFILE ↗</button><span id="my-profile-edit-status" class="inline-status" role="status"></span></div>
      </form>`;
    show(panel, true);
    setStatus("my-profile-status", "YOUR PROFILE IS UP TO DATE.", "success");
    $("my-profile-edit-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      if (!currentUser?.emailVerified) return toast("Verify your email before editing your profile.", "error");
      const displayName = $("my-profile-display-name").value.trim();
      const role = $("my-profile-role").value;
      const bio = $("my-profile-bio").value.trim();
      if (displayName.length < 2 || displayName.length > 60 || bio.length > 280 || !ROLE_LABELS[role]) {
        return setStatus("my-profile-edit-status", "Check your display name, role and bio length.", "error");
      }
      const button = $("save-my-profile"); button.disabled = true;
      setStatus("my-profile-edit-status", "Saving your changes…");
      try {
        await updateDoc(doc(db, "profiles", currentUser.uid), { displayName, role, bio, updatedAt: serverTimestamp() });
        try { await updateProfile(currentUser, { displayName }); }
        catch (authError) { console.warn("Auth display name did not update; public profile is saved.", authError); }
        profileCache.delete(currentUser.uid);
        toast("Your profile has been updated.", "success");
        await loadMyProfile();
      } catch (error) {
        setStatus("my-profile-edit-status", friendlyError(error), "error");
        if (button) button.disabled = false;
      }
    });
  } catch (error) {
    setStatus("my-profile-status", friendlyError(error), "error");
  }
}

// --------------------------- AUTHENTICATION ---------------------------
let pendingLegalUser = null;
let pendingLegalMethod = "email";
let pendingNeedsAgeConfirmation = false;
let loginAuthInProgress = false;
let loginConsentPromptUid = null;

function legalAcceptanceChecked() {
  return Boolean($("legal-acceptance")?.checked);
}
function currentUserAuthMethod(user) {
  return user?.providerData?.some(provider => provider.providerId === "google.com") ? "google" : "email";
}
async function readLegalAcceptance(user) {
  if (!user?.uid) return null;
  try {
    const snap = await getDoc(doc(db, "accountConsents", user.uid));
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    console.warn("Legal acceptance lookup failed", error);
    return null;
  }
}
async function saveLegalAcceptance(user, method, { confirmAge = false } = {}) {
  if (!user?.uid) throw new Error("Your account could not be verified. Please sign in again.");
  const previous = await readLegalAcceptance(user);
  const ageConfirmed18 = confirmAge || previous?.ageConfirmed18 === true;
  if (!ageConfirmed18) throw new Error("An 18+ age confirmation is required for a Hangar community account.");
  await setDoc(doc(db, "accountConsents", user.uid), {
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
    ageConfirmed18,
    method: method === "google" ? "google" : "email",
    acceptedAt: serverTimestamp()
  }, { merge: true });
}
async function hasCurrentLegalAcceptance(user) {
  const data = await readLegalAcceptance(user);
  return Boolean(data && data.termsVersion === TERMS_VERSION && data.privacyVersion === PRIVACY_VERSION && data.ageConfirmed18 === true);
}
function showLoginMode(mode) {
  const signup = mode === "signup";
  pendingLegalUser = null;
  pendingNeedsAgeConfirmation = false;
  loginConsentPromptUid = null;
  show($("legal-reacceptance"), false);
  show($("auth-tabs"), true);
  show($("google-auth-wrap"), true);
  show($("auth-form"), true);
  show($("signup-fields"), signup);
  show($("signup-legal-fields"), signup);
  $("tab-signin")?.classList.toggle("active", !signup);
  $("tab-signup")?.classList.toggle("active", signup);
  if ($("auth-submit")) $("auth-submit").innerHTML = signup ? "CREATE ACCOUNT <span>↗</span>" : "SIGN IN <span>↗</span>";
  if ($("auth-password")) $("auth-password").autocomplete = signup ? "new-password" : "current-password";
  show($("forgot-password"), !signup);
}
async function completeSignedInFlow(user, method) {
  if (!user?.emailVerified) {
    show($("verification-panel"), true);
    setStatus("auth-status", "Please verify your email before contributing.", "error");
    return;
  }
  const acceptance = await readLegalAcceptance(user);
  const current = acceptance
    && acceptance.termsVersion === TERMS_VERSION
    && acceptance.privacyVersion === PRIVACY_VERSION
    && acceptance.ageConfirmed18 === true;
  if (current) {
    pendingLegalUser = null;
    loginConsentPromptUid = null;
    await ensureProfile(user);
    location.href = safeNext();
    return;
  }
  if (loginConsentPromptUid === user.uid) return;
  loginConsentPromptUid = user.uid;
  pendingLegalUser = user;
  pendingLegalMethod = method === "google" ? "google" : "email";
  pendingNeedsAgeConfirmation = acceptance?.ageConfirmed18 !== true;
  show($("auth-tabs"), false);
  show($("google-auth-wrap"), false);
  show($("auth-form"), false);
  show($("signup-legal-fields"), false);
  show($("forgot-password"), false);
  show($("legal-reacceptance"), true);
  show($("reauthorize-age-wrap"), pendingNeedsAgeConfirmation);
  if ($("reauthorize-age")) $("reauthorize-age").checked = false;
  if ($("reauthorize-legal")) $("reauthorize-legal").checked = false;
  setStatus("auth-status", pendingNeedsAgeConfirmation
    ? "This account needs an initial adult-eligibility confirmation and acceptance of the current policies."
    : "The Terms or Privacy Policy have changed. Please review and accept the current versions.");
}
async function handleGoogleSignIn() {
  const button = $("google-signin");
  const signup = $("tab-signup")?.classList.contains("active");
  if (signup && !legalAcceptanceChecked()) return setStatus("auth-status", "Confirm that you are 18 or older and accept the Terms and Privacy Policy before creating an account.", "error");
  loginAuthInProgress = true;
  if (button) button.disabled = true;
  setStatus("auth-status", "Opening Google sign-in…");
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const result = await signInWithPopup(auth, provider);
    if (signup) {
      await saveLegalAcceptance(result.user, "google", { confirmAge: true });
      if (result.user.emailVerified) await ensureProfile(result.user);
      location.href = safeNext();
      return;
    }
    const additional = getAdditionalUserInfo(result);
    if (additional?.isNewUser) {
      try { await deleteUser(result.user); } catch (deleteError) { console.warn("New unregistered Google account could not be removed immediately", deleteError); }
      try { await signOut(auth); } catch (signOutError) { console.warn("Could not end new Google session", signOutError); }
      setStatus("auth-status", "This Google account does not yet have a Hangar account. Choose CREATE ACCOUNT, confirm that you are 18 or older, and then continue with Google.", "error");
      return;
    }
    await completeSignedInFlow(result.user, "google");
  } catch (error) {
    setStatus("auth-status", friendlyError(error), "error");
  } finally {
    loginAuthInProgress = false;
    if (button) button.disabled = false;
  }
}
async function handleAuthForm(event) {
  event.preventDefault();
  const signup = $("tab-signup")?.classList.contains("active");
  if (signup && !legalAcceptanceChecked()) return setStatus("auth-status", "Confirm that you are 18 or older and accept the Terms and Privacy Policy before creating an account.", "error");
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const button = $("auth-submit");
  loginAuthInProgress = true;
  button.disabled = true;
  setStatus("auth-status", signup ? "Creating your account…" : "Signing in…");
  try {
    if (signup) {
      const displayName = $("display-name").value.trim();
      if (displayName.length < 2) throw new Error("Please enter a display name with at least two characters.");
      if (password.length < 8) throw new Error("Use a password with at least eight characters.");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await saveLegalAcceptance(credential.user, "email", { confirmAge: true });
      await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user);
      setStatus("auth-status", "Account created. Verify your email, then return and sign in to contribute.", "success");
      show($("verification-panel"), true);
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await completeSignedInFlow(credential.user, "email");
    }
  } catch (error) {
    setStatus("auth-status", friendlyError(error), "error");
  } finally {
    loginAuthInProgress = false;
    button.disabled = false;
  }
}
async function continueLegalAcceptance() {
  const user = pendingLegalUser;
  if (!user) return setStatus("auth-status", "Please sign in again to continue.", "error");
  if (!$("reauthorize-legal")?.checked) return setStatus("auth-status", "Please accept the current Terms of Use and acknowledge the Privacy Policy.", "error");
  if (pendingNeedsAgeConfirmation && !$("reauthorize-age")?.checked) return setStatus("auth-status", "Confirm that you are at least 18 years old to use a Hangar community account.", "error");
  const button = $("continue-legal-acceptance");
  if (button) button.disabled = true;
  try {
    await saveLegalAcceptance(user, pendingLegalMethod, { confirmAge: pendingNeedsAgeConfirmation });
    await ensureProfile(user);
    location.href = safeNext();
  } catch (error) {
    setStatus("auth-status", friendlyError(error), "error");
    if (button) button.disabled = false;
  }
}
function initLoginPage() {
  showLoginMode("signin");
  $("tab-signin")?.addEventListener("click", () => showLoginMode("signin"));
  $("tab-signup")?.addEventListener("click", () => showLoginMode("signup"));
  $("auth-form")?.addEventListener("submit", handleAuthForm);
  $("google-signin")?.addEventListener("click", handleGoogleSignIn);
  $("continue-legal-acceptance")?.addEventListener("click", continueLegalAcceptance);
  $("cancel-legal-acceptance")?.addEventListener("click", async () => {
    try { await signOut(auth); } catch (error) { console.warn("Sign-out during eligibility check failed", error); }
    location.href = "../index.html";
  });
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
function friendlyError(error) {
  const code = error?.code || "";
  const messages = {
    "permission-denied": "This action was blocked by Firestore security rules. Confirm the latest StratoCrux rules are published, your email is verified, and your account has accepted the current Terms and Privacy Policy.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account already exists for this email. Try signing in instead.",
    "auth/weak-password": "Choose a stronger password with at least eight characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account was found for this email.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before finishing.",
    "auth/unauthorized-domain": "This website domain is not authorised in Firebase Authentication settings. Add stratocrux-aviation.pages.dev to Authorized domains.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase Authentication.",
    "auth/too-many-requests": "Too many attempts. Please wait a while and try again.",
    "failed-precondition": "A Firestore index or database setting is missing. Check the browser console for the details."
  };
  return messages[code] || error?.message || "Something went wrong. Please try again.";
}

function init() {
  if (!configReady) return configWarning();
  if (!RECAPTCHA_ENTERPRISE_SITE_KEY || RECAPTCHA_ENTERPRISE_SITE_KEY.includes("PASTE_")) return appCheckWarning();
  const app = initializeApp(firebaseConfig);
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
    isTokenAutoRefreshEnabled: true
  });
  // App Check must be initialised before Auth and Firestore are used.
  auth = getAuth(app);
  db = getFirestore(app);
  const page = document.body.dataset.page;
  if (page === "feed") initFeedPage();
  if (page === "composer") {
    $("conversation-form")?.addEventListener("submit", handleConversationSubmit);
    $("conversation-type")?.addEventListener("change", updateComposerType);
    updateComposerType();
  }
  if (page === "conversation") loadConversation();
  if (page === "login") initLoginPage();
  if (page === "members") { $("member-search")?.addEventListener("input", renderMembers); loadMembers(); }
  if (page === "member") loadMember();
  onAuthStateChanged(auth, async user => {
    currentUser = user;
    renderAuthNav(user);
    if (user?.emailVerified && page !== "login") {
      const accepted = await hasCurrentLegalAcceptance(user);
      if (!accepted) {
        const next = location.href;
        try { await signOut(auth); } catch (error) { console.warn("Could not refresh account consent", error); }
        location.href = loginUrl(next);
        return;
      }
    }
    if (page === "login" && user?.emailVerified && !loginAuthInProgress) {
      await completeSignedInFlow(user, currentUserAuthMethod(user));
    }
    if (user?.emailVerified && page !== "login") {
      try { await ensureProfile(user); } catch (error) { console.warn("Profile setup skipped", error); }
    }
    if (page === "composer") showComposerGate(user);
    if (page === "feed") showComposerGate(user);
    if (page === "conversation" && currentConversation) {
      await renderConversation(currentConversation);
      await loadReplies(currentConversation.id);
    }
    if (page === "member") await loadMember();
    if (page === "my-profile") await loadMyProfile();
    if (page === "login" && user?.emailVerified) show($("verification-panel"), false);
  });
}
init();
