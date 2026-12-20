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

var auth = firebase.auth();
var db = firebase.firestore();
var storage = null;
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

var currentUserData = null;

// Populate 54 African countries & default student sections on load
window.addEventListener("DOMContentLoaded", () => {
  const countrySelect = document.getElementById("regCountry");
  if (countrySelect && countrySelect.options.length === 0) {
    AFRICAN_COUNTRIES.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      if (c === "Nigeria") opt.selected = true;
      countrySelect.appendChild(opt);
    });
  }
  if (document.getElementById("stuClass")) {
    updateStudentSections();
  }
  loadDynamicBranches();
});

function loadDynamicBranches() {
  db.collection("school_branches").onSnapshot(snap => {
    if (snap.empty) return;
    const regBranch = document.getElementById("regBranch");
    if (!regBranch) return;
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
  if (e) e.preventDefault();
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
  if (e) e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPassword").value;
  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    alert(err.message);
  }
}

async function handleForgotPassword(e) {
  if (e) e.preventDefault();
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
