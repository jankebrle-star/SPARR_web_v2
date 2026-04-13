// ============================================================
//  SPARR — Auth & Database Utilities
//  Included on every page that needs Firebase
// ============================================================

// ── AUTH HELPERS ─────────────────────────────────────────────

async function sparrLogin(email, password) {
  const { signInWithEmailAndPassword } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
  return signInWithEmailAndPassword(window._auth, email, password);
}

async function sparrRegister(email, password, profileData) {
  const { createUserWithEmailAndPassword, updateProfile } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
  const cred = await createUserWithEmailAndPassword(window._auth, email, password);
  await updateProfile(cred.user, { displayName: profileData.name });
  await saveProfile(cred.user.uid, { ...profileData, email, uid: cred.user.uid, createdAt: Date.now(), points: 0, sessions: 0, wins: 0, followers: [], following: [], photoURL: "" });
  await sendWelcomeEmail(profileData.name, email);
  return cred.user;
}

async function sparrLogout() {
  const { signOut } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
  await signOut(window._auth);
  window.location.href = "/index.html";
}

async function sparrResetPassword(email) {
  const { sendPasswordResetEmail } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
  return sendPasswordResetEmail(window._auth, email);
}

// ── PROFILE (FIRESTORE) ──────────────────────────────────────

async function saveProfile(uid, data) {
  const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  return setDoc(doc(window._db, "fighters", uid), data, { merge: true });
}

async function getProfile(uid) {
  const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const snap = await getDoc(doc(window._db, "fighters", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function getAllFighters(filters = {}) {
  const { collection, getDocs, query, where, orderBy, limit } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  let q = collection(window._db, "fighters");
  const constraints = [];
  if (filters.sport) constraints.push(where("sport", "==", filters.sport));
  constraints.push(orderBy("points", "desc"));
  if (filters.limit) constraints.push(limit(filters.limit));
  const snap = await getDocs(query(q, ...constraints));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── FOLLOW SYSTEM ────────────────────────────────────────────

async function followFighter(currentUid, targetUid, targetEmail, targetName, currentName) {
  const { doc, updateDoc, arrayUnion, arrayRemove, getDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const currentDoc = doc(window._db, "fighters", currentUid);
  const targetDoc  = doc(window._db, "fighters", targetUid);
  const snap = await getDoc(currentDoc);
  const already = (snap.data()?.following || []).includes(targetUid);
  if (already) {
    await updateDoc(currentDoc, { following: arrayRemove(targetUid) });
    await updateDoc(targetDoc,  { followers: arrayRemove(currentUid) });
    return false; // unfollowed
  } else {
    await updateDoc(currentDoc, { following: arrayUnion(targetUid) });
    await updateDoc(targetDoc,  { followers: arrayUnion(currentUid) });
    // notify via email (only on follow, not unfollow)
    await sendFollowEmail(targetEmail, targetName, currentName);
    return true; // followed
  }
}

// ── SPARRING REQUESTS ────────────────────────────────────────

async function sendSparringRequest(fromUid, fromName, toUid, toEmail, toName, message) {
  const { collection, addDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const req = {
    fromUid, fromName, toUid, toName,
    message: message || "Hi, I'd like to spar with you!",
    status: "pending",
    createdAt: Date.now()
  };
  await addDoc(collection(window._db, "sparringRequests"), req);
  await sendSparringEmail(toEmail, toName, fromName, message);
  return req;
}

async function getSparringRequests(uid) {
  const { collection, getDocs, query, where, orderBy } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const snap = await getDocs(query(
    collection(window._db, "sparringRequests"),
    where("toUid", "==", uid),
    orderBy("createdAt", "desc")
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function updateSparringStatus(requestId, status) {
  const { doc, updateDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  return updateDoc(doc(window._db, "sparringRequests", requestId), { status });
}

// ── CHAT / MESSAGES ──────────────────────────────────────────

function getChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

async function sendMessage(fromUid, fromName, toUid, toName, toEmail, text) {
  const { collection, addDoc, doc, setDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const chatId = getChatId(fromUid, toUid);
  // Save message
  await addDoc(collection(window._db, "chats", chatId, "messages"), {
    fromUid, fromName, toUid, text, ts: Date.now()
  });
  // Update chat meta
  await setDoc(doc(window._db, "chats", chatId), {
    participants: [fromUid, toUid],
    participantNames: { [fromUid]: fromName, [toUid]: toName },
    lastMessage: text,
    lastMessageTs: Date.now(),
    [`unread_${toUid}`]: true
  }, { merge: true });
  // Email notification (throttled — only if recipient not recently active)
  await sendMessageEmail(toEmail, toName, fromName, text);
}

async function getMessages(uid1, uid2, callback) {
  const { collection, query, orderBy, onSnapshot } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const chatId = getChatId(uid1, uid2);
  return onSnapshot(
    query(collection(window._db, "chats", chatId, "messages"), orderBy("ts", "asc")),
    snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() })))
  );
}

async function getChats(uid) {
  const { collection, getDocs, query, where, orderBy } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const snap = await getDocs(query(
    collection(window._db, "chats"),
    where("participants", "array-contains", uid),
    orderBy("lastMessageTs", "desc")
  ));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function markChatRead(chatId, uid) {
  const { doc, updateDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  return updateDoc(doc(window._db, "chats", chatId), { [`unread_${uid}`]: false });
}

// ── WALL POSTS ───────────────────────────────────────────────

async function createPost(uid, name, postData) {
  const { collection, addDoc } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  return addDoc(collection(window._db, "wallPosts"), {
    uid, authorName: name, ...postData,
    replies: 0, createdAt: Date.now()
  });
}

async function getWallPosts(sport = null) {
  const { collection, getDocs, query, where, orderBy } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
  const constraints = [orderBy("createdAt", "desc")];
  if (sport) constraints.unshift(where("sport", "==", sport));
  const snap = await getDocs(query(collection(window._db, "wallPosts"), ...constraints));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── PROFILE PHOTO UPLOAD ─────────────────────────────────────

async function uploadProfilePhoto(uid, file) {
  const { ref, uploadBytes, getDownloadURL } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js");
  const storageRef = ref(window._storage, `avatars/${uid}`);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  await saveProfile(uid, { photoURL: url });
  return url;
}

// ── EMAIL FUNCTIONS (via EmailJS) ────────────────────────────

async function sendWelcomeEmail(name, email) {
  if (!window.emailjs) return;
  return emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templates.welcome, {
    to_name: name, to_email: email,
    app_name: APP_NAME, app_url: APP_URL
  });
}

async function sendSparringEmail(toEmail, toName, fromName, message) {
  if (!window.emailjs) return;
  return emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templates.sparring, {
    to_name: toName, to_email: toEmail,
    from_name: fromName, message: message || "I'd like to spar with you!",
    app_url: APP_URL
  });
}

async function sendMessageEmail(toEmail, toName, fromName, preview) {
  if (!window.emailjs) return;
  return emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templates.message, {
    to_name: toName, to_email: toEmail,
    from_name: fromName, preview,
    app_url: APP_URL
  });
}

async function sendFollowEmail(toEmail, toName, fromName) {
  if (!window.emailjs) return;
  return emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templates.follow, {
    to_name: toName, to_email: toEmail,
    from_name: fromName, app_url: APP_URL
  });
}

// ── LEADERBOARD ──────────────────────────────────────────────

async function getLeaderboard(limitN = 20) {
  return getAllFighters({ limit: limitN });
}

// ── UTILITY ──────────────────────────────────────────────────

function timeAgo(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return `${Math.floor(diff/86400000)}d ago`;
}

function initials(name = "") {
  return name.split(" ").map(n => n[0]).join("").slice(0,2).toUpperCase();
}

function sportColor(sport = "") {
  const map = { boxing:"#f5951a", mma:"#ab2e2e", bjj:"#2c5aa0", kickbox:"#c03030", wrestling:"#2d6a1a", "muay thai":"#8b5a2b" };
  return map[sport.toLowerCase()] || "#f5951a";
}

// ── SESSION STATE (localStorage cache) ──────────────────────

function getCachedUser()   { try { return JSON.parse(localStorage.getItem("sparr_user") || "null"); } catch { return null; } }
function setCachedUser(u)  { localStorage.setItem("sparr_user", JSON.stringify(u)); }
function clearCachedUser() { localStorage.removeItem("sparr_user"); }
