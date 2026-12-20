// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAAAr871lCnx8-Pb_8iotXYZE06x-Gp-Ls",
  authDomain: "https://firebaseapp.com",
  databaseURL: "https://firebaseio.com",
  projectId: "tcgs-group-of-schools",
  storageBucket: "tcgs-group-of-schools.firebasestorage.app",
  messagingSenderId: "364119808561",
  appId: "1:364119808561:web:b7f1ce69f137350457d310",
  measurementId: "G-GWYSJ5CJP0"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.firestore();
let storage = null;
try {
  storage = firebase.storage();
} catch (err) {
  console.warn("Firebase Storage not initialized yet:", err);
}

const DEFAULT_ADMIN_EMAIL = "famousbestie162@gmail.com";
const AFRICAN_COUNTRIES = [
  "Nigeria", "Ghana", "Kenya", "South Africa", "Cameroon", "Niger", "Benin", "Togo",
  "Chad", "Egypt", "Ethiopia", "Uganda", "Tanzania", "Rwanda", "Senegal", "Ivory Coast",
  "Mali", "Burkina Faso", "Guinea", "Sierra Leone", "Liberia", "Gambia", "Morocco",
  "Algeria", "Tunisia", "Libya", "Sudan", "South Sudan", "Somalia", "Eritrea", "Djibouti",
  "DR Congo", "Republic of the Congo", "Gabon", "Equatorial Guinea", "Central African Republic",
  "Angola", "Zambia", "Zimbabwe", "Malawi", "Mozambique", "Namibia", "Botswana",
  "Lesotho", "Eswatini", "Madagascar", "Mauritius", "Seychelles", "Comoros", "Cape Verde",
  "Sao Tome and Principe", "Burundi", "Mauritania"
];

let currentUserData = null;

// Populate 54 African countries & default student sections on load
window.addEventListener("DOMContentLoaded", () => {
  const countrySelect = document.getElementById("regCountry");
  AFRICAN_COUNTRIES.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    if (c === "Nigeria") opt.selected = true;
    countrySelect.appendChild(opt);
  });
  updateStudentSections();
  loadDynamicBranches();
});

function loadDynamicBranches() {
  db.collection("school_branches").onSnapshot(snap => {
    if (snap.empty) return;
    const regBranch = document.getElementById("regBranch");
    regBranch.innerHTML = "";
    snap.forEach(doc => {
      const name = doc.data().name;
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      regBranch.appendChild(opt);
    });
  });
}

function branchKey(branchName) {
  return (branchName || "kano_headquarters").toLowerCase().replace(/[^a-z0-9]+/g, "_");
}

function switchAuthTab(tab) {
  document.getElementById("loginForm").classList.toggle("hidden", tab !== "login");
  document.getElementById("registerForm").classList.toggle("hidden", tab !== "register");
  document.getElementById("tabLogin").classList.toggle("active", tab === "login");
  document.getElementById("tabRegister").classList.toggle("active", tab === "register");
}

function togglePass(inputId, btn) {
  const inp = document.getElementById(inputId);
  const isPass = inp.type === "password";
  inp.type = isPass ? "text" : "password";
  btn.innerHTML = isPass ? '<i class="fa-solid fa-eye-slash"></i>' : '<i class="fa-solid fa-eye"></i>';
}

function toggleRoleExtraFields() {
  const role = document.getElementById("regRole").value;
  document.getElementById("studentFields").classList.toggle("hidden", role !== "student");
  document.getElementById("parentFields").classList.toggle("hidden", role !== "parent");
  document.getElementById("teacherFields").classList.toggle("hidden", role !== "teacher");
}

function updateStudentSections() {
  const cls = document.getElementById("stuClass").value;
  const secSelect = document.getElementById("stuSection");
  secSelect.innerHTML = "";
  const isSenior = cls.startsWith("SS");
  const list = isSenior ? ["Science", "Art", "Commercial"] : ["Section A", "Section B", "Section C", "Section D"];
  list.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s;
    opt.textContent = s;
    secSelect.appendChild(opt);
  });
}

// REGISTER + AUTOMATED WELCOME EMAIL FOR PARENTS & STUDENTS
async function handleRegister(e) {
  e.preventDefault();
  const fullName = document.getElementById("regFullName").value.trim();
  const username = document.getElementById("regUsername").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const gender = document.getElementById("regGender").value;
  const country = document.getElementById("regCountry").value;
  const branch = document.getElementById("regBranch").value;
  let role = document.getElementById("regRole").value;
  const pass = document.getElementById("regPassword").value;
  const confirm = document.getElementById("regConfirmPassword").value;

  if (pass !== confirm) {
    alert("Passwords do not match.");
    return;
  }

  if (email.toLowerCase() === DEFAULT_ADMIN_EMAIL.toLowerCase()) {
    role = "main_admin";
  }

  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    const uid = cred.user.uid;
    const userDoc = {
      uid,
      fullName,
      username,
      email,
      gender,
      country,
      branch,
      branchKey: branchKey(branch),
      role,
      acceptedRules: true,
      isRestricted: false,
      reportCount: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    let extraDetail = "";
    if (role === "student") {
      userDoc.studentClass = document.getElementById("stuClass").value;
      userDoc.studentSection = document.getElementById("stuSection").value;
      extraDetail = `Class: ${userDoc.studentClass} (${userDoc.studentSection})`;
    } else if (role === "parent") {
      userDoc.phoneNumber = document.getElementById("parPhone").value.trim();
      userDoc.familyName = document.getElementById("parFamilyName").value.trim();
      extraDetail = `Family Name: ${userDoc.familyName} | Phone: ${userDoc.phoneNumber}`;
    } else if (role === "teacher") {
      userDoc.formTeacherClass = document.getElementById("tchFormClass").value.trim();
      userDoc.assignedSubjects = "Pending Backend Admin Assignment";
    }

    await db.collection("users").doc(uid).set(userDoc);

    // Automated Welcome Email trigger for Parents & Students
    if (role === "student" || role === "parent") {
      await db.collection("mail").add({
        to: email,
        message: {
          subject: `Welcome to TCIS Group of Schools (${branch})`,
          text: `Dear ${fullName},\n\nWelcome to Tony Cheta Int'l Schools (TCIS Group of Schools) — ${branch}!\nYour ${role.toUpperCase()} account is active.\n${extraDetail}\n\nYou can sign in across the TCIS Web Portal, Main Android App, and TCIS Lite with the same login.`
        }
      });
    }
  } catch (err) {
    alert(err.message);
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPassword").value;
  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    alert(err.message);
  }
}

async function handleForgotPassword(e) {
  e.preventDefault();
  const email = prompt("Enter your registered TCIS email address for password reset:");
  if (!email) return;
  try {
    await auth.sendPasswordResetEmail(email.trim());
    alert("Password reset email sent! Check your inbox.");
  } catch (err) {
    alert(err.message);
  }
}

function handleLogout() {
  auth.signOut();
}

// AUTH STATE LISTENER
auth.onAuthStateChanged(user => {
  if (!user) {
    currentUserData = null;
    document.getElementById("authSection").classList.remove("hidden");
    document.getElementById("portalDashboard").classList.add("hidden");
    document.getElementById("restrictedSection").classList.add("hidden");
    document.getElementById("logoutBtn").classList.add("hidden");
    return;
  }

  db.collection("users").doc(user.uid).onSnapshot(doc => {
    if (!doc.exists) return;
    currentUserData = doc.data();
    document.getElementById("authSection").classList.add("hidden");
    document.getElementById("logoutBtn").classList.remove("hidden");

    if (currentUserData.isRestricted) {
      document.getElementById("portalDashboard").classList.add("hidden");
      document.getElementById("restrictedSection").classList.remove("hidden");
      return;
    }

    document.getElementById("restrictedSection").classList.add("hidden");
    document.getElementById("portalDashboard").classList.remove("hidden");
    setupDashboardForUser();
  });
});

function setupDashboardForUser() {
  const u = currentUserData;
  document.getElementById("welcomeUserTitle").textContent = `Welcome, ${u.fullName}`;
  const roleLabel = u.role.replace("_", " ").toUpperCase();
  const classTag = u.studentClass ? ` • ${u.studentClass} (${u.studentSection})` : (u.formTeacherClass ? ` • Form Teacher: ${u.formTeacherClass}` : "");
  document.getElementById("userBadgePill").textContent = `${u.branch} • ${roleLabel}${classTag}`;
  document.getElementById("composerBranchLabel").textContent = u.branch;

  const isAdmin = ["main_admin", "primary_admin", "vice_admin", "secondary_admin"].includes(u.role);
  document.getElementById("adminTabBtn").classList.toggle("hidden", !isAdmin);
  document.getElementById("adminLiveControls").classList.toggle("hidden", !isAdmin);

  // Settings prefill
  document.getElementById("setDisplayName").value = u.fullName || "";
  document.getElementById("setPrimaryAvatar").value = u.primaryAvatar || "";
  document.getElementById("setSecondaryAvatar").value = u.secondaryAvatar || "";
  if (u.primaryAvatar) {
    document.getElementById("avatarPreview").style.backgroundImage = `url('${u.primaryAvatar}')`;
    document.getElementById("avatarPreview").textContent = "";
  }
  if (u.secondaryAvatar) {
    document.getElementById("coverPreview").style.backgroundImage = `url('${u.secondaryAvatar}')`;
    document.getElementById("coverPreview").textContent = "";
  }

  listenBranchFeed();
  listenBranchChat();
  listenLiveStream();
  renderDirectory();
  if (isAdmin) listenAdminPanel();
}

function showPortalTab(tabId, btn) {
  document.querySelectorAll(".portal-tab").forEach(el => el.classList.add("hidden"));
  document.getElementById(tabId).classList.remove("hidden");
  document.querySelectorAll(".nav-pill").forEach(el => el.classList.remove("active"));
  btn.classList.add("active");
}

// BRANCH-ISOLATED GENERAL FEED
async function createPost() {
  const text = document.getElementById("postContent").value.trim();
  const mediaUrl = document.getElementById("postMediaUrl").value.trim();
  const targetClass = document.getElementById("postTargetClass").value;
  if (!text && !mediaUrl) return;

  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("posts").add({
    authorId: currentUserData.uid,
    authorName: currentUserData.fullName,
    authorRole: currentUserData.role,
    branch: currentUserData.branch,
    text,
    mediaUrl,
    targetClass,
    isPinned: false,
    isRestricted: false,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  document.getElementById("postContent").value = "";
  document.getElementById("postMediaUrl").value = "";
}

function listenBranchFeed() {
  const bKey = branchKey(currentUserData.branch);
  const isAdmin = ["main_admin", "primary_admin", "vice_admin", "secondary_admin"].includes(currentUserData.role);

  db.collection("branches").doc(bKey).collection("posts")
    .orderBy("isPinned", "desc")
    .onSnapshot(snap => {
      const list = document.getElementById("feedList");
      list.innerHTML = "";
      snap.forEach(doc => {
        const p = doc.data();
        if (p.isRestricted && !isAdmin && p.authorId !== currentUserData.uid) return;

        const isOwner = p.authorId === currentUserData.uid;
        const div = document.createElement("div");
        div.className = `card post-item ${p.isPinned ? "pinned" : ""}`;
        div.innerHTML = `
          <div class="post-header">
            <div>
              <strong>${p.authorName}</strong> <span class="badge-navy">${p.branch} &bull; ${p.authorRole}</span>
              ${p.isPinned ? '<span class="badge-gold">PINNED</span>' : ""}
              ${p.isRestricted ? '<span class="btn-danger">RESTRICTED BY ADMIN</span>' : ""}
            </div>
            <small class="muted">Audience: ${p.targetClass || "All"}</small>
          </div>
          <p>${p.text || ""}</p>
          ${p.mediaUrl ? `<p style="margin-top:8px;"><a href="${p.mediaUrl}" target="_blank" class="link-navy"><i class="fa-solid fa-photo-film"></i> View Attached Media</a></p>` : ""}
          <div class="post-actions">
            ${isOwner ? `<button class="btn btn-sm btn-outline" onclick="editPost('${doc.id}', \`${(p.text || "").replace(/`/g, "")}\`)"><i class="fa-solid fa-pen"></i> Edit</button>` : ""}
            <button class="btn btn-sm btn-navy-border" onclick="reportTarget('${p.authorId}', '${p.authorRole}', '${doc.id}')"><i class="fa-solid fa-flag"></i> Report Post</button>
            ${isAdmin ? `<button class="btn btn-sm btn-gold" onclick="togglePinPost('${doc.id}', ${!!p.isPinned})">${p.isPinned ? "Unpin" : "Feature/Pin"}</button>` : ""}
            ${isAdmin ? `<button class="btn btn-sm btn-danger" onclick="toggleRestrictPost('${doc.id}', ${!!p.isRestricted})">${p.isRestricted ? "Un-restrict" : "Restrict Post"}</button>` : ""}
          </div>
        `;
        list.appendChild(div);
      });
    });
}

async function editPost(postId, oldText) {
  const updated = prompt("Edit your post:", oldText);
  if (updated === null) return;
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("posts").doc(postId).update({
    text: updated.trim() + " (Edited)"
  });
}

async function togglePinPost(postId, currentState) {
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("posts").doc(postId).update({ isPinned: !currentState });
}

async function toggleRestrictPost(postId, currentState) {
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("posts").doc(postId).update({ isRestricted: !currentState });
}

// REPORT POST OR USER (AUTO-RESTRICTS STUDENTS/PARENTS AT 5 UNIQUE REPORTS)
async function reportTarget(targetUserId, targetRole, postId) {
  const reason = prompt("Reason for reporting (e.g., Misinformation, Harassment, Violates Community Standards):");
  if (!reason) return;
  const bKey = branchKey(currentUserData.branch);
  const repId = `${targetUserId}_${currentUserData.uid}_${postId || "user"}`;
  await db.collection("branches").doc(bKey).collection("reports").doc(repId).set({
    targetUserId,
    targetRole,
    reporterId: currentUserData.uid,
    reporterName: currentUserData.fullName,
    targetPostId: postId || "",
    reason,
    branch: currentUserData.branch,
    timestamp: firebase.firestore.FieldValue.serverTimestamp()
  });

  if (targetRole === "student" || targetRole === "parent") {
    const snap = await db.collection("branches").doc(bKey).collection("reports")
      .where("targetUserId", "==", targetUserId).get();
    if (snap.size >= 5) {
      await db.collection("users").doc(targetUserId).update({
        isRestricted: true,
        restrictedReason: "Auto-restricted after 5 unique reports"
      });
    }
  }
  alert("Report sent directly to all Backend Admins of " + currentUserData.branch);
}

async function submitRestrictionAppeal() {
  const msg = document.getElementById("appealText").value.trim();
  if (!msg) return;
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("reports").add({
    targetUserId: currentUserData.uid,
    targetRole: currentUserData.role,
    reporterId: currentUserData.uid,
    reason: "APPEAL: " + msg,
    branch: currentUserData.branch,
    timestamp: firebase.firestore.FieldValue.serverTimestamp()
  });
  alert("Appeal submitted to your Branch Primary Admin.");
}

// BRANCH-ISOLATED CHAT
async function sendChatMessage() {
  const text = document.getElementById("chatInput").value.trim();
  if (!text) return;
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("room_messages").add({
    senderId: currentUserData.uid,
    senderName: currentUserData.fullName,
    senderRole: currentUserData.role,
    text,
    timestamp: firebase.firestore.FieldValue.serverTimestamp()
  });
  document.getElementById("chatInput").value = "";
}

function listenBranchChat() {
  const bKey = branchKey(currentUserData.branch);
  db.collection("branches").doc(bKey).collection("room_messages")
    .orderBy("timestamp", "asc")
    .limitToLast(50)
    .onSnapshot(snap => {
      const box = document.getElementById("chatMessages");
      box.innerHTML = "";
      snap.forEach(doc => {
        const m = doc.data();
        const isMe = m.senderId === currentUserData.uid;
        const div = document.createElement("div");
        div.className = `msg-bubble ${isMe ? "msg-out" : "msg-in"}`;
        div.innerHTML = `<small><strong>${m.senderName}</strong> (${m.senderRole})</small><br/>${m.text}`;
        box.appendChild(div);
      });
      box.scrollTop = box.scrollHeight;
    });
}

// DIRECTORY & LOCATOR (PARENTS SAME-BRANCH ONLY; STUDENTS CROSS-BRANCH PEERS)
function renderDirectory() {
  const q = (document.getElementById("locatorSearch").value || "").toLowerCase();
  const isStudent = currentUserData.role === "student";
  document.getElementById("locatorDesc").textContent = isStudent
    ? "Find classmates & course-mates across all TCIS branches (with verified branch badges) + teachers & admins in your branch."
    : `Showing verified parents, teachers, and branch admins strictly inside ${currentUserData.branch}.`;

  db.collection("users").get().then(snap => {
    const grid = document.getElementById("directoryGrid");
    grid.innerHTML = "";
    snap.forEach(doc => {
      const u = doc.data();
      if (u.uid === currentUserData.uid) return;
      const sameBranch = u.branch === currentUserData.branch;

      // Parents can only locate parents, teachers, and admins of the SAME branch
      if (!isStudent && !sameBranch) return;
      // Students can locate classmates across branches OR teachers/admins in their own branch
      if (isStudent && !sameBranch && u.role !== "student") return;

      const searchable = `${u.fullName} ${u.role} ${u.branch} ${u.studentClass || ""} ${u.studentSection || ""} ${u.familyName || ""} ${u.assignedSubjects || ""}`.toLowerCase();
      if (q && !searchable.includes(q)) return;

      const card = document.createElement("div");
      card.className = "dir-card";
      card.innerHTML = `
        <strong>${u.fullName}</strong> (${u.gender || ""})<br/>
        <span class="badge-navy">${u.branch} &bull; ${u.role.toUpperCase()}</span>
        ${u.studentClass ? `<p class="small-note">Class: ${u.studentClass} (${u.studentSection})</p>` : ""}
        ${u.formTeacherClass ? `<p class="small-note">Form Teacher: ${u.formTeacherClass}<br/>Subjects: ${u.assignedSubjects || ""}</p>` : ""}
        ${u.familyName ? `<p class="small-note">Family: ${u.familyName}</p>` : ""}
        <button class="btn btn-sm btn-danger" style="margin-top:6px;" onclick="reportTarget('${u.uid}', '${u.role}', '')">Report</button>
      `;
      grid.appendChild(card);
    });
  });
}

// ADMIN LIVE STREAMING
async function startAdminLive() {
  const title = document.getElementById("liveStreamTitle").value.trim();
  const url = document.getElementById("liveStreamUrl").value.trim();
  if (!title) return;
  const bKey = branchKey(currentUserData.branch);
  await db.collection("branches").doc(bKey).collection("live_stream").doc("current").set({
    title,
    url,
    hostName: currentUserData.fullName,
    branch: currentUserData.branch,
    isLive: true,
    startedAt: firebase.firestore.FieldValue.serverTimestamp()
  });
}

function listenLiveStream() {
  const bKey = branchKey(currentUserData.branch);
  db.collection("branches").doc(bKey).collection("live_stream").doc("current").onSnapshot(doc => {
    const box = document.getElementById("liveStreamDisplay");
    if (!doc.exists || !doc.data().isLive) {
      box.innerHTML = '<p class="muted">No active Admin live broadcast on this branch right now.</p>';
      return;
    }
    const d = doc.data();
    box.innerHTML = `
      <div class="red-warning"><i class="fa-solid fa-circle-dot"></i> <strong>LIVE NOW:</strong> ${d.title} (Host: ${d.hostName})</div>
      ${d.url ? `<p><a href="${d.url}" target="_blank" class="btn btn-gold">Open Live Video Stream</a></p>` : ""}
    `;
  });
}

// SETTINGS SAVE
async function saveProfileSettings() {
  const fullName = document.getElementById("setDisplayName").value.trim();
  const primaryAvatar = document.getElementById("setPrimaryAvatar").value.trim();
  const secondaryAvatar = document.getElementById("setSecondaryAvatar").value.trim();
  await db.collection("users").doc(currentUserData.uid).update({
    fullName,
    primaryAvatar,
    secondaryAvatar
  });
  alert("Profile & Dual Avatars updated!");
}

function applyWebFont(fontCss) {
  document.body.style.fontFamily = fontCss;
}

// BACKEND ADMIN CONTROL CENTER
async function addNewBranch() {
  const name = document.getElementById("newBranchName").value.trim();
  if (!name) return;
  await db.collection("school_branches").doc(branchKey(name)).set({ name });
  document.getElementById("newBranchName").value = "";
  alert("New branch added: " + name);
}

function listenAdminPanel() {
  const isMainAdmin = currentUserData.role === "main_admin";
  db.collection("users").onSnapshot(snap => {
    const list = document.getElementById("adminMembersList");
    list.innerHTML = "";
    snap.forEach(doc => {
      const u = doc.data();
      if (!isMainAdmin && u.branch !== currentUserData.branch) return;

      const row = document.createElement("div");
      row.className = "dir-card";
      row.style.marginBottom = "8px";
      row.innerHTML = `
        <strong>${u.fullName}</strong> (${u.email}) &bull; ${u.gender || ""} &bull; <span class="badge-navy">${u.branch} &bull; ${u.role}</span>
        ${u.role === "parent" ? `<br/><small>Phone: ${u.phoneNumber || ""} | Family: ${u.familyName || ""}</small>` : ""}
        ${u.role === "student" ? `<br/><small>Class: ${u.studentClass || ""} (${u.studentSection || ""})</small>` : ""}
        ${u.role === "teacher" ? `<br/><small>Form Class: ${u.formTeacherClass || ""} | Subjects: ${u.assignedSubjects || ""}</small>` : ""}
        <div style="margin-top:6px; display:flex; gap:6px; flex-wrap:wrap;">
          ${u.role !== "secondary_admin" && u.role !== "main_admin" ? `<button class="btn btn-sm btn-danger" onclick="toggleRestrictUser('${u.uid}', ${!!u.isRestricted})">${u.isRestricted ? "Un-restrict Account" : "Restrict Account"}</button>` : ""}
          ${isMainAdmin ? `<button class="btn btn-sm btn-gold" onclick="assignRole('${u.uid}', 'primary_admin')">Make Primary Admin</button>` : ""}
          ${(isMainAdmin || currentUserData.role === "primary_admin") ? `<button class="btn btn-sm btn-navy" onclick="assignRole('${u.uid}', 'vice_admin')">Make Vice Admin</button>` : ""}
          ${u.role === "teacher" ? `<button class="btn btn-sm btn-outline" style="color:var(--navy);border-color:var(--navy);" onclick="assignTeacherSubjects('${u.uid}')">Assign Yearly Subjects</button>` : ""}
        </div>
      `;
      list.appendChild(row);
    });
  });

  const bKey = branchKey(currentUserData.branch);
  db.collection("branches").doc(bKey).collection("reports").onSnapshot(snap => {
    const rList = document.getElementById("adminReportsList");
    rList.innerHTML = snap.empty ? '<p class="muted">No reports on this branch.</p>' : "";
    snap.forEach(doc => {
      const r = doc.data();
      const item = document.createElement("div");
      item.className = "red-warning";
      item.innerHTML = `<strong>Target ID:</strong> ${r.targetUserId} (${r.targetRole}) &mdash; <strong>Reason:</strong> ${r.reason}`;
      rList.appendChild(item);
    });
  });
}

async function toggleRestrictUser(uid, currentState) {
  await db.collection("users").doc(uid).update({ isRestricted: !currentState });
}

async function assignRole(uid, newRole) {
  await db.collection("users").doc(uid).update({ role: newRole });
  alert("Role updated to " + newRole);
}

async function assignTeacherSubjects(uid) {
  const subj = prompt("Enter subjects assigned to this teacher for the year (e.g., Mathematics, Further Maths):");
  if (!subj) return;
  await db.collection("users").doc(uid).update({ assignedSubjects: subj });
}
