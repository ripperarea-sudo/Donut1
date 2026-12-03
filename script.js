import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile, sendPasswordResetEmail,
  setPersistence, browserLocalPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, collection, addDoc, getDocs, query, where, orderBy, limit, serverTimestamp, updateDoc, increment
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-functions.js";

const firebaseConfig = {
  apiKey: "AIzaSyCYWxRW7_0qoOuosHTlSucdRUnpTEY_d0s",
  authDomain: "donut-971cb.firebaseapp.com",
  projectId: "donut-971cb",
  storageBucket: "donut-971cb.firebasestorage.app",
  messagingSenderId: "837787238556",
  appId: "1:837787238556:web:dcc464a5c73b7343a36d59",
  measurementId: "G-BN0G6W180M"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const storage = getStorage(app);
const db = getFirestore(app);
const functions = getFunctions(app, "asia-southeast1");
const askDonutAI = httpsCallable(functions, "askDonutAI");

const $ = (id) => document.getElementById(id);
let currentUser = null;
let isRegister = false;
let memberData = {};
let activeUpload = false;
let memberDataReady = false;

function withFirestoreTimeout(promise, label = "Firestore", ms = 20000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = window.setTimeout(() => {
        const error = new Error(`${label} ใช้เวลานานเกิน 20 วินาที ตรวจสอบอินเทอร์เน็ตและ Firestore Rules แล้วลองใหม่`);
        error.code = "deadline-exceeded";
        reject(error);
      }, ms);
    })
  ]).finally(() => window.clearTimeout(timer));
}

function notify(message) {
  const toast = $("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => toast.classList.remove("show"), 3200);
}
function setText(id, value) { const el = $(id); if (el) el.textContent = value ?? ""; }
function friendlyError(error) {
  const map = {
    "storage/unauthorized": "Firebase Storage ปฏิเสธสิทธิ์ ตรวจสอบ Storage Rules ให้ UID ตรงกับผู้ใช้ที่เข้าสู่ระบบ",
    "storage/bucket-not-found": "ไม่พบ Storage Bucket โปรดตรวจสอบ Firebase Storage และชื่อ Bucket",
    "storage/no-default-bucket": "โปรเจกต์ยังไม่ได้เปิด Firebase Storage",
    "storage/retry-limit-exceeded": "อัปโหลดไม่สำเร็จเนื่องจากเครือข่ายขัดข้องหรือ Firebase ติดต่อไม่ได้ ลองเปลี่ยนเครือข่ายแล้วอัปโหลดใหม่",
    "storage/canceled": "การอัปโหลดถูกยกเลิก กรุณาลองใหม่",
    "storage/unknown": "Firebase Storage เกิดข้อผิดพลาดชั่วคราว ตรวจสอบ Bucket และ Storage Rules",
    "storage/invalid-checksum": "ไฟล์ที่ส่งไม่สมบูรณ์ กรุณาเลือกรูปแล้วอัปโหลดใหม่",
    "permission-denied": "ไม่มีสิทธิ์เข้าถึงข้อมูล โปรดตรวจสอบ Firestore Rules",
    "unavailable": "บริการ Firebase ยังไม่พร้อมใช้งาน กรุณาลองใหม่",
    "deadline-exceeded": "Firestore ไม่ตอบกลับภายใน 20 วินาที ตรวจสอบอินเทอร์เน็ต, Firestore Rules และสถานะ Firebase แล้วลองใหม่",
    "network-request-failed": "เชื่อมต่อเครือข่ายไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต",
    "auth/unauthorized-domain": "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication",
    "functions/internal": "DONUT AI หรือ Cloud Function เกิดข้อผิดพลาดที่ฝั่งเซิร์ฟเวอร์ ตรวจสอบ Logs ของ askDonutAI และ Secret GEMINI_API_KEY",
    "functions/permission-denied": "บัญชีนี้ไม่มีสิทธิ์เรียกใช้บริการดังกล่าว",
    "functions/unavailable": "Cloud Function ยังไม่พร้อมใช้งาน กรุณาตรวจสอบการ Deploy และภูมิภาค asia-southeast1",
    "functions/not-found": "ยังไม่ได้ติดตั้ง Cloud Function askDonutAI"
  };
  return map[error?.code] || error?.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
}

// Authentication
$("switchMode")?.addEventListener("click", (event) => {
  event.preventDefault();
  isRegister = !isRegister;
  $("authForm")?.reset();
  setText("authMessage", "");
  $("nameGroup")?.classList.toggle("hidden", !isRegister);
  $("name").required = isRegister;
  $("authOptions")?.classList.toggle("hidden", isRegister);
  setText("submitText", isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ");
  setText("authSubtitle", isRegister ? "สร้างบัญชี DONUT ของคุณ" : "เข้าสู่ระบบเพื่อเริ่มต้นการเดินทาง");
  setText("switchLabel", isRegister ? "มีบัญชีแล้ว?" : "ยังไม่มีบัญชี?");
  setText("switchMode", isRegister ? "เข้าสู่ระบบ" : "สมัครสมาชิก");
});
function togglePassword() {
  const input = $("password");
  const icon = $("togglePassword");
  const showing = input.type === "password";
  input.type = showing ? "text" : "password";
  icon?.classList.toggle("bx-show", !showing);
  icon?.classList.toggle("bx-hide", showing);
}
$("togglePassword")?.addEventListener("click", togglePassword);
$("togglePassword")?.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePassword(); }
});
$("authForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("email").value.trim();
  const password = $("password").value;
  const name = $("name").value.trim();
  const button = $("submitBtn");
  const label = $("submitText");
  button.disabled = true;
  label.textContent = isRegister ? "กำลังสมัครสมาชิก..." : "กำลังเข้าสู่ระบบ...";
  setText("authMessage", "");
  try {
    await setPersistence(auth, $("remember")?.checked ? browserLocalPersistence : browserSessionPersistence);
    if (isRegister) {
      if (!name) throw new Error("กรุณากรอกชื่อสมาชิก");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(db, "users", credential.user.uid), {
        displayName: name, createdAt: new Date().toISOString(), avatarFrame: "neon"
      }, { merge: true });
      notify("สมัครสมาชิกสำเร็จ");
    } else {
      await signInWithEmailAndPassword(auth, email, password);
      notify("เข้าสู่ระบบสำเร็จ");
    }
  } catch (error) {
    setText("authMessage", friendlyError(error));
    $("authMessage").style.color = "#fca5a5";
  } finally {
    button.disabled = false;
    label.textContent = isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ";
  }
});
$("forgotPassword")?.addEventListener("click", async (event) => {
  event.preventDefault();
  const email = $("email").value.trim();
  if (!email) { setText("authMessage", "กรุณากรอกอีเมลก่อน"); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    setText("authMessage", "ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว");
    $("authMessage").style.color = "#86efac";
  } catch (error) { setText("authMessage", friendlyError(error)); }
});

// Navigation
const pageTitles = {
  arcade:"DONUT Arcade", pet:"DONUT Pet", social:"Social & Friends", store:"ร้านค้า & ของสะสม", quests:"ภารกิจ & อันดับ", home:"หน้าหลัก", profile:"โปรไฟล์ของฉัน", activity:"กิจกรรมของฉัน",
  portfolio:"ผลงาน", payment:"ช่องทางการโอน", contact:"ช่องทางการติดต่อ",
  settings:"ตั้งค่า", iphone18:"iPhone 18 Pro Max", ai:"DONUT AI"
};
function openPage(page) {
  document.querySelectorAll(".page-section").forEach(section => section.classList.add("hidden"));
  const target = $(`${page}Page`);
  if (!target) return;
  target.classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.page === page));
  setText("pageTitle", pageTitles[page] || "DONUT");
}
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => openPage(button.dataset.page)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => openPage(button.dataset.go)));

// Theme
function setTheme(light) {
  document.body.classList.toggle("light", light);
  const icon = document.querySelector("#themeBtn i");
  if (icon) icon.className = light ? "bx bx-moon" : "bx bx-sun";
  localStorage.setItem("donutTheme", light ? "light" : "dark");
}
setTheme(localStorage.getItem("donutTheme") === "light");
$("themeBtn")?.addEventListener("click", () => setTheme(!document.body.classList.contains("light")));
$("settingThemeBtn")?.addEventListener("click", () => setTheme(!document.body.classList.contains("light")));

// Profile image helpers
const avatarSelectors = [".avatar-frame"];
function setImageStatus(message, error = false) {
  const el = $("imageUploadStatus");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", error);
}
function applyAvatarImage(url) {
  document.querySelectorAll(".avatar-image").forEach(img => {
    if (url) { img.src = url; img.style.display = "block"; }
    else { img.removeAttribute("src"); img.style.display = ""; }
    img.closest(".avatar-frame")?.classList.toggle("has-photo", Boolean(url));
  });
}
function applyCoverImage(url) {
  const cover = $("coverPreview");
  const display = $("profileCoverDisplay");
  [cover, display].filter(Boolean).forEach(el => {
    if (url) {
      el.style.backgroundImage = `linear-gradient(0deg,rgba(5,5,15,.24),rgba(5,5,15,.05)),url("${url}")`;
      el.classList.add("has-cover");
    } else {
      el.style.backgroundImage = "";
      el.classList.remove("has-cover");
    }
  });
}
function applyFrame(frame = "neon") {
  document.querySelectorAll(".avatar-frame").forEach(el => {
    el.classList.remove("frame-neon","frame-gold","frame-ice","frame-galaxy");
    el.classList.add(`frame-${frame}`);
  });
}
function compressImage(file, maxEdge = 1500, quality = 0.84) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("ไฟล์ที่เลือกไม่ใช่รูปภาพ"));
    if (file.size > 12 * 1024 * 1024) return reject(new Error("รูปมีขนาดเกิน 12 MB"));
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      try {
        const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => {
          URL.revokeObjectURL(objectUrl);
          if (blob) resolve(blob); else reject(new Error("แปลงรูปภาพไม่สำเร็จ"));
        }, "image/jpeg", quality);
      } catch (error) { URL.revokeObjectURL(objectUrl); reject(error); }
    };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("อ่านไฟล์รูปภาพไม่ได้")); };
    image.src = objectUrl;
  });
}
function uploadBlobWithProgress(blob, path) {
  return new Promise((resolve, reject) => {
    if (!navigator.onLine) {
      reject(new Error("อุปกรณ์ไม่ได้เชื่อมต่ออินเทอร์เน็ต กรุณาตรวจสอบ Wi-Fi หรือเครือข่ายมือถือ"));
      return;
    }
    const task = uploadBytesResumable(storageRef(storage, path), blob, {
      contentType: "image/jpeg",
      cacheControl: "public,max-age=3600"
    });
    // ใช้ inactivity timeout แทนการจำกัดเวลารวม เพื่อรองรับเครือข่ายช้า
    let settled = false;
    let timeout = null;
    const clearUploadTimer = () => { if (timeout) window.clearTimeout(timeout); };
    const fail = error => {
      if (settled) return;
      settled = true;
      clearUploadTimer();
      reject(error);
    };
    const resetUploadTimer = () => {
      clearUploadTimer();
      timeout = window.setTimeout(() => {
        task.cancel();
        fail(new Error("การอัปโหลดไม่มีความคืบหน้านานเกิน 3 นาที ตรวจสอบอินเทอร์เน็ตและ Firebase Storage Bucket/Rules แล้วลองใหม่"));
      }, 180000);
    };
    resetUploadTimer();
    task.on("state_changed", snapshot => {
      resetUploadTimer();
      const percent = snapshot.totalBytes ? Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100) : 0;
      const stateText = snapshot.state === "paused" ? "หยุดชั่วคราว" : "กำลังอัปโหลด";
      setImageStatus(`${stateText} ${percent}%`);
    }, error => {
      fail(error);
    }, async () => {
      if (settled) return;
      clearUploadTimer();
      try {
        const url = await getDownloadURL(task.snapshot.ref);
        if (!settled) { settled = true; resolve(url); }
      } catch (error) { fail(error); }
    });
  });
}
async function saveMemberData(patch) {
  if (!currentUser) throw new Error("กรุณาเข้าสู่ระบบใหม่");
  await withFirestoreTimeout(setDoc(doc(db, "users", currentUser.uid), { ...patch, updatedAt: new Date().toISOString() }, { merge: true }), "บันทึกข้อมูลสมาชิก");
  memberData = { ...memberData, ...patch };
}
async function handleImageSelection(input, kind) {
  const file = input.files?.[0];
  if (!file || !currentUser || activeUpload) return;
  activeUpload = true;
  input.disabled = true;
  const localUrl = URL.createObjectURL(file);
  const oldUrl = kind === "avatar" ? memberData.avatarUrl : memberData.coverUrl;
  if (kind === "avatar") applyAvatarImage(localUrl); else applyCoverImage(localUrl);
  setImageStatus("กำลังเตรียมรูปภาพ...");
  try {
    const blob = await compressImage(file);
    const extensionPath = `users/${currentUser.uid}/${kind}/${Date.now()}.jpg`;
    const downloadUrl = await uploadBlobWithProgress(blob, extensionPath);
    const field = kind === "avatar" ? "avatarUrl" : "coverUrl";
    await saveMemberData({ [field]: downloadUrl });
    if (kind === "avatar") applyAvatarImage(downloadUrl); else applyCoverImage(downloadUrl);
    await syncPublicProfile();
    setImageStatus("บันทึกรูปเรียบร้อยแล้ว");
    notify("อัปโหลดรูปสำเร็จ");
  } catch (error) {
    console.error("DONUT image upload:", error);
    if (kind === "avatar") applyAvatarImage(oldUrl || ""); else applyCoverImage(oldUrl || "");
    setImageStatus(friendlyError(error), true);
    notify("อัปโหลดไม่สำเร็จ: " + friendlyError(error));
  } finally {
    URL.revokeObjectURL(localUrl);
    input.value = "";
    input.disabled = false;
    activeUpload = false;
  }
}
$("profilePhotoInput")?.addEventListener("change", () => handleImageSelection($("profilePhotoInput"), "avatar"));
$("coverPhotoInput")?.addEventListener("change", () => handleImageSelection($("coverPhotoInput"), "cover"));
document.querySelectorAll(".avatar-image").forEach(img => img.addEventListener("error", () => setImageStatus("โหลดรูปไม่สำเร็จ ตรวจสอบ Storage URL และสิทธิ์การอ่าน", true)));
$("avatarFrameSelect")?.addEventListener("change", async () => {
  if (!currentUser) return;
  applyFrame($("avatarFrameSelect").value);
  try { await saveMemberData({ avatarFrame: $("avatarFrameSelect").value }); await syncPublicProfile(); notify("บันทึกกรอบโปรไฟล์แล้ว"); }
  catch (error) { notify(friendlyError(error)); }
});

// Contact and portfolio
function normalizeContactUrl(type, raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) {
    try { const url = new URL(value); return ["http:","https:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
  }
  const clean = value.replace(/^@/, "");
  if (type === "facebook") return `https://www.facebook.com/${encodeURIComponent(clean)}`;
  if (type === "instagram") return `https://www.instagram.com/${encodeURIComponent(clean)}/`;
  if (type === "line") return `https://line.me/R/ti/p/${encodeURIComponent(value.startsWith("@") ? value : "@" + value)}`;
  return "";
}
function renderContactPreview(contacts = {}) {
  const preview = $("contactPreview");
  if (!preview) return;
  preview.replaceChildren();
  const rows = [
    ["Facebook","facebook",contacts.facebook,"bxl-facebook-circle"],
    ["LINE","line",contacts.line,"bxl-line"],
    ["Instagram","instagram",contacts.instagram,"bxl-instagram"]
  ];
  rows.filter(row => row[2]).forEach(([label,type,value,icon]) => {
    const a = document.createElement("a");
    a.className = `contact-link ${type}`;
    a.href = normalizeContactUrl(type, value);
    a.target = "_blank"; a.rel = "noopener noreferrer";
    const i = document.createElement("i"); i.className = `bx ${icon}`;
    const span = document.createElement("span"); span.textContent = `${label} · ${value}`;
    a.append(i, span); preview.append(a);
  });
}
function renderPortfolio(items = []) {
  const list = $("portfolioList");
  if (!list) return;
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p"); empty.className = "empty"; empty.textContent = "ยังไม่มีผลงาน"; list.append(empty); return;
  }
  items.forEach((item, index) => {
    const card = document.createElement("article"); card.className = "portfolio-item";
    const title = document.createElement("h4"); title.textContent = item.title || "ผลงาน";
    const description = document.createElement("p"); description.textContent = item.description || "";
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "small-btn danger"; remove.textContent = "ลบผลงาน";
    remove.addEventListener("click", async () => {
      const next = (memberData.portfolio || []).filter((_, i) => i !== index);
      try { await saveMemberData({ portfolio: next }); renderPortfolio(next); await syncPublicProfile(); notify("ลบผลงานแล้ว"); }
      catch (error) { notify(friendlyError(error)); }
    });
    card.append(title, description, remove); list.append(card);
  });
}
$("addPortfolioBtn")?.addEventListener("click", async () => {
  const button = $("addPortfolioBtn");
  const titleInput = $("portfolioTitle");
  const descriptionInput = $("portfolioDescription");
  const title = titleInput?.value.trim() || "";
  const description = descriptionInput?.value.trim() || "";
  if (!currentUser) return notify("กรุณาเข้าสู่ระบบก่อนเพิ่มผลงาน");
  if (!memberDataReady) return notify("ระบบกำลังโหลดข้อมูลสมาชิก กรุณารอสักครู่แล้วลองใหม่");
  if (!title) { titleInput?.focus(); return notify("กรุณากรอกชื่อผลงานก่อน"); }
  if (button.disabled) return;
  button.disabled = true;
  const oldLabel = button.innerHTML;
  button.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> กำลังบันทึก...";
  try {
    // ใช้ข้อมูลสมาชิกที่โหลดไว้แล้ว ไม่ยิง getDoc ซ้ำก่อนบันทึก
    // เพราะ getDoc ที่รอเครือข่ายอาจทำให้ปุ่มค้างโดยไม่มี feedback
    const existing = Array.isArray(memberData.portfolio) ? memberData.portfolio : [];
    const items = [...existing, { title, description, createdAt: new Date().toISOString() }].slice(-50);
    await saveMemberData({ portfolio: items });
    renderPortfolio(items);
    if (titleInput) titleInput.value = "";
    if (descriptionInput) descriptionInput.value = "";
    try { await syncPublicProfile(); } catch (publicError) { console.warn("Public profile sync skipped:", publicError); }
    notify("เพิ่มผลงานสำเร็จแล้ว");
  } catch (error) {
    console.error("Add portfolio failed:", error);
    notify("เพิ่มผลงานไม่สำเร็จ: " + friendlyError(error));
  } finally {
    button.disabled = false;
    button.innerHTML = oldLabel;
  }
});
$("portfolioDescription")?.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") $("addPortfolioBtn")?.click();
});

// Payments / contacts
const bankSelect = $("paymentBank");
bankSelect?.addEventListener("change", () => $("paymentBankOther")?.classList.toggle("hidden", bankSelect.value !== "อื่นๆ"));
$("savePaymentBtn")?.addEventListener("click", async () => {
  const bank = bankSelect.value === "อื่นๆ" ? $("paymentBankOther").value.trim() : bankSelect.value;
  const payment = { bank, name: $("paymentName").value.trim(), number: $("paymentNumber").value.trim(), note: $("paymentNote").value.trim() };
  if (!payment.bank || !payment.name || !payment.number) return notify("กรุณากรอกธนาคาร ชื่อบัญชี และเลขบัญชีให้ครบ");
  try { await saveMemberData({ payment }); await syncPublicProfile(); notify("บันทึกช่องทางการโอนแล้ว"); }
  catch (error) { notify(friendlyError(error)); }
});
$("saveContactBtn")?.addEventListener("click", async () => {
  const contacts = {
    facebook: $("contactFacebook").value.trim(),
    line: $("contactLine").value.trim(),
    instagram: $("contactInstagram").value.trim()
  };
  try { await saveMemberData({ contacts }); renderContactPreview(contacts); await syncPublicProfile(); notify("บันทึกช่องทางติดต่อแล้ว"); }
  catch (error) { notify(friendlyError(error)); }
});

// Public profile publishing: separate, explicit opt-in document with only selected public fields.
function publicProfileUrl(uid = currentUser?.uid) {
  return uid ? `${location.origin}${location.pathname.replace(/[^/]*$/, "")}public.html?u=${encodeURIComponent(uid)}` : "";
}
async function syncPublicProfile() {
  if (!currentUser) return;
  const enabled = $("publicProfileEnabled")?.checked ?? Boolean(memberData.publicEnabled);
  if (!enabled) return;
  const profile = {
    isPublic: true,
    displayName: currentUser.displayName || "สมาชิก DONUT",
    bio: memberData.bio || "",
    avatarUrl: memberData.avatarUrl || "",
    coverUrl: memberData.coverUrl || "",
    avatarFrame: memberData.avatarFrame || "neon",
    portfolio: Array.isArray(memberData.portfolio) ? memberData.portfolio.slice(0,50) : [],
    contacts: memberData.contacts || {},
    showPayment: Boolean(memberData.publicPaymentEnabled),
    payment: memberData.publicPaymentEnabled ? (memberData.payment || null) : null,
    updatedAt: new Date().toISOString()
  };
  await setDoc(doc(db, "publicProfiles", currentUser.uid), profile);
}
$("savePublicProfile")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const enabled = $("publicProfileEnabled").checked;
  const showPayment = $("publicPaymentEnabled").checked;
  const bio = $("profileBio").value.trim();
  try {
    await saveMemberData({ publicEnabled: enabled, publicPaymentEnabled: showPayment, bio });
    if (enabled) {
      memberData.publicEnabled = true;
      memberData.publicPaymentEnabled = showPayment;
      await syncPublicProfile();
      $("publicProfileUrl").value = publicProfileUrl();
      $("publicProfileUrl").disabled = false;
      notify("เปิดหน้าโปรไฟล์สาธารณะแล้ว");
    } else {
      await deleteDoc(doc(db, "publicProfiles", currentUser.uid)).catch(() => {});
      $("publicProfileUrl").value = "";
      notify("ปิดหน้าโปรไฟล์สาธารณะแล้ว");
    }
  } catch (error) { notify("บันทึกไม่สำเร็จ: " + friendlyError(error)); }
});
$("copyPublicProfile")?.addEventListener("click", async () => {
  const value = $("publicProfileUrl").value;
  if (!value) return notify("กรุณาเปิดหน้าโปรไฟล์สาธารณะและบันทึกก่อน");
  try { await navigator.clipboard.writeText(value); notify("คัดลอกลิงก์แล้ว"); }
  catch { $("publicProfileUrl").select(); document.execCommand("copy"); notify("คัดลอกลิงก์แล้ว"); }
});

// Load member data
async function loadMemberData(user) {
  memberDataReady = false;
  const snapshot = await withFirestoreTimeout(getDoc(doc(db, "users", user.uid)), "โหลดข้อมูลสมาชิก");
  memberData = snapshot.exists() ? snapshot.data() : {};
  memberDataReady = true;
  applyAvatarImage(memberData.avatarUrl || "");
  applyCoverImage(memberData.coverUrl || "");
  applyFrame(memberData.avatarFrame || "neon");
  if ($("avatarFrameSelect")) $("avatarFrameSelect").value = memberData.avatarFrame || "neon";
  $("profileBio").value = memberData.bio || "";
  $("publicProfileEnabled").checked = Boolean(memberData.publicEnabled);
  $("publicPaymentEnabled").checked = Boolean(memberData.publicPaymentEnabled);
  $("publicProfileUrl").value = memberData.publicEnabled ? publicProfileUrl(user.uid) : "";
  $("paymentBank").value = memberData.payment?.bank || "";
  if (memberData.payment?.bank && ![...$("paymentBank").options].some(o => o.value === memberData.payment.bank)) {
    $("paymentBank").value = "อื่นๆ"; $("paymentBankOther").value = memberData.payment.bank; $("paymentBankOther").classList.remove("hidden");
  } else $("paymentBankOther").classList.toggle("hidden", $("paymentBank").value !== "อื่นๆ");
  $("paymentName").value = memberData.payment?.name || "";
  $("paymentNumber").value = memberData.payment?.number || "";
  $("paymentNote").value = memberData.payment?.note || "";
  $("contactFacebook").value = memberData.contacts?.facebook || "";
  $("contactLine").value = memberData.contacts?.line || "";
  $("contactInstagram").value = memberData.contacts?.instagram || "";
  renderPortfolio(memberData.portfolio || []);
  renderContactPreview(memberData.contacts || {});
}

// Account dashboard and auth state
function showDashboard(user) {
  currentUser = user;
  $("authPage").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  const name = user.displayName || "สมาชิก DONUT";
  ["welcomeName","sideName","profileName","detailName","homeProfileName"].forEach(id => setText(id, name));
  setText("profileEmail", user.email || "-"); setText("detailEmail", user.email || "-");
  const date = user.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString("th-TH",{day:"numeric",month:"long",year:"numeric"}) : "-";
  setText("joinDate", date); setText("detailDate", date);
  openPage("home");
  renderTasks();
  initDonutV4().catch(error => { console.error("V4 init", error); notify("โหลด DONUT V4 ไม่สำเร็จ: " + friendlyError(error)); });
  loadMemberData(user).catch(error => { console.error(error); notify("โหลดข้อมูลสมาชิกไม่สำเร็จ: " + friendlyError(error)); });
}
onAuthStateChanged(auth, user => {
  if (user) showDashboard(user);
  else {
    currentUser = null;
    memberDataReady = false;
    memberData = {};
    $("dashboard").classList.add("hidden");
    $("authPage").classList.remove("hidden");
  }
});

// Logout and edit display name
async function logout() {
  try { await signOut(auth); $("authForm").reset(); isRegister = false; notify("ออกจากระบบแล้ว"); }
  catch (error) { notify(friendlyError(error)); }
}
$("logoutBtn")?.addEventListener("click", logout);
$("settingLogout")?.addEventListener("click", logout);
$("editNameBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const nextName = prompt("กรอกชื่อสมาชิกใหม่");
  if (!nextName?.trim()) return;
  try {
    await updateProfile(currentUser, { displayName: nextName.trim() });
    await currentUser.reload();
    setText("welcomeName", nextName.trim()); setText("sideName", nextName.trim());
    setText("profileName", nextName.trim()); setText("detailName", nextName.trim());
    await syncPublicProfile();
    notify("เปลี่ยนชื่อสมาชิกแล้ว");
  } catch (error) { notify(friendlyError(error)); }
});

// Personal tasks
function taskKey() { return currentUser ? `donutTasks_${currentUser.uid}` : null; }
function getTasks() { try { return JSON.parse(localStorage.getItem(taskKey())) || []; } catch { return []; } }
function saveTasks(items) { if (taskKey()) localStorage.setItem(taskKey(), JSON.stringify(items)); }
function renderTasks() {
  const list = $("taskList"); if (!list || !currentUser) return;
  list.replaceChildren();
  const items = getTasks();
  if (!items.length) { const p = document.createElement("p"); p.className="empty"; p.textContent="ยังไม่มีกิจกรรม เริ่มเพิ่มรายการแรกของคุณได้เลย!"; list.append(p); return; }
  items.forEach((item,index) => {
    const row=document.createElement("div"); row.className="task-row"+(item.done?" done":"");
    const check=document.createElement("input"); check.type="checkbox"; check.checked=Boolean(item.done);
    check.addEventListener("change",()=>{const next=getTasks();next[index].done=check.checked;saveTasks(next);renderTasks();});
    const label=document.createElement("span");label.textContent=item.text;
    const remove=document.createElement("button");remove.type="button";remove.innerHTML="<i class='bx bx-trash'></i>";
    remove.addEventListener("click",()=>{const next=getTasks();next.splice(index,1);saveTasks(next);renderTasks();});
    row.append(check,label,remove);list.append(row);
  });
}
$("addTask")?.addEventListener("click", () => {
  if (!currentUser) return;
  const input=$("taskInput");const value=input.value.trim();
  if (!value) return notify("กรุณากรอกกิจกรรม");
  const items=getTasks();items.push({text:value,done:false});saveTasks(items);input.value="";renderTasks();
});
$("taskInput")?.addEventListener("keydown",e=>{if(e.key==="Enter")$("addTask").click();});

// DONUT AI: Gemini key stays in Cloud Functions Secret Manager.
const aiHistory = [];
function appendAIMessage(role, text) {
  const box=$("aiChatMessages");if(!box)return;
  const bubble=document.createElement("div");bubble.className=`ai-message ${role}`;bubble.textContent=text;box.append(bubble);box.scrollTop=box.scrollHeight;
}
$("aiChatForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const input=$("aiChatInput");const button=$("aiSendBtn");const prompt=input.value.trim();
  if (!prompt || !currentUser) return;
  if (prompt.length>2000) return notify("ข้อความยาวเกิน 2,000 ตัวอักษร");
  appendAIMessage("user",prompt);aiHistory.push({role:"user",text:prompt});input.value="";button.disabled=true;
  button.innerHTML="<i class='bx bx-loader-alt bx-spin'></i> กำลังคิด...";
  try {
    const response=await askDonutAI({message:prompt,history:aiHistory.slice(-10)});
    const answer=response.data?.answer || "ยังไม่ได้รับคำตอบจาก AI";
    appendAIMessage("assistant",answer);aiHistory.push({role:"assistant",text:answer});
  } catch(error) {
    console.error("DONUT AI:",error);
    const code = error?.code || "unknown";
    const message = friendlyError(error);
    appendAIMessage("assistant", `ขออภัย ตอนนี้ DONUT AI ตอบกลับไม่ได้\n${message}\nรหัสข้อผิดพลาด: ${code}`);
  } finally {button.disabled=false;button.innerHTML="<i class='bx bx-send'></i> ส่งข้อความ";input.focus();}
});

// Public page should be served by public.html; don't show dashboard in this route.


// ================= DONUT V4 ULTIMATE =================
const V4_STORE = [
  {id:"frame-gold",name:"Royal Gold Frame",desc:"กรอบโปรไฟล์สีทอง",price:120,icon:"👑"},
  {id:"pet-crown",name:"มงกุฎสัตว์เลี้ยง",desc:"เครื่องประดับสุดพิเศษ",price:90,icon:"👑"},
  {id:"theme-galaxy",name:"Galaxy Theme",desc:"ธีมอวกาศสำหรับโปรไฟล์",price:160,icon:"🌌"},
  {id:"sticker-star",name:"Star Sticker Pack",desc:"ชุดสติกเกอร์ดาว",price:50,icon:"⭐"}
];
let v4Data = {coins:0,xp:0,level:1,pet:{name:"โดนัทน้อย",level:1,happy:70,energy:70},inventory:[],claimed:[],friends:[]};
let memoryDeck=[], memoryOpen=[], memoryMatches=0, reactionTimer=null, reactionStart=0, reactionReady=false;
const v4UserRef=()=>doc(db,"users",currentUser.uid);
async function saveV4(patch){v4Data={...v4Data,...patch};await setDoc(v4UserRef(),{v4:v4Data},{merge:true});await setDoc(doc(db,"leaderboard",currentUser.uid),{uid:currentUser.uid,name:currentUser.displayName||"สมาชิก DONUT",xp:v4Data.xp||0,level:v4Data.level||1},{merge:true});renderV4Stats();}
function renderV4Stats(){setText("v4Coins",v4Data.coins||0);setText("v4Xp",v4Data.xp||0);setText("v4Level",v4Data.level||1);setText("petName",v4Data.pet?.name||"โดนัทน้อย");setText("petLevel",v4Data.pet?.level||1);setText("petHappy",v4Data.pet?.happy??70);setText("petEnergy",v4Data.pet?.energy??70);setText("petEmoji",v4Data.pet?.emoji||"🐣");}
async function awardV4(coins,xp,reason){const nextXp=(v4Data.xp||0)+xp;const nextLevel=Math.floor(nextXp/100)+1;await saveV4({coins:(v4Data.coins||0)+coins,xp:nextXp,level:nextLevel});notify(`${reason} +${coins} เหรียญ · +${xp} XP`);}
async function initDonutV4(){if(!currentUser)return;const snap=await getDoc(v4UserRef());v4Data={...v4Data,...(snap.data()?.v4||{})};v4Data.pet={...{name:"โดนัทน้อย",level:1,happy:70,energy:70},...(v4Data.pet||{})};renderV4Stats();renderStore();renderQuests();renderCollection();await loadCommunity();await loadFriends();await loadLeaderboard();}
function renderStore(){const box=$("storeItems");if(!box)return;box.replaceChildren();V4_STORE.forEach(item=>{const card=document.createElement("article");card.className="store-item";const owned=(v4Data.inventory||[]).includes(item.id);card.innerHTML=`<div class="store-icon">${item.icon}</div><h4>${item.name}</h4><p>${item.desc}</p><b>🪙 ${item.price}</b>`;const btn=document.createElement("button");btn.type="button";btn.className="small-btn";btn.textContent=owned?"มีแล้ว":"แลกของรางวัล";btn.disabled=owned;btn.addEventListener("click",async()=>{if(v4Data.coins<item.price)return notify("เหรียญไม่เพียงพอ");await saveV4({coins:v4Data.coins-item.price,inventory:[...(v4Data.inventory||[]),item.id]});renderStore();renderCollection();notify("แลกของรางวัลสำเร็จ!");});card.append(btn);box.append(card);});}
function renderCollection(){const box=$("collectionList");if(!box)return;box.replaceChildren();const owned=V4_STORE.filter(x=>(v4Data.inventory||[]).includes(x.id));if(!owned.length){box.textContent="ยังไม่มีไอเท็มสะสม ลองแวะร้านค้าดูนะ";return;}owned.forEach(x=>{const el=document.createElement("span");el.className="collection-chip";el.textContent=`${x.icon} ${x.name}`;box.append(el);});}
function renderQuests(){const box=$("questList");if(!box)return;box.replaceChildren();const tasks=[{id:"play",title:"เล่นมินิเกม 1 ครั้ง",coins:15,xp:20},{id:"feed",title:"ให้อาหารสัตว์เลี้ยง",coins:10,xp:10},{id:"post",title:"แชร์โพสต์ในชุมชน",coins:15,xp:20},{id:"portfolio",title:"สร้างผลงานชิ้นแรก",coins:20,xp:25}];tasks.forEach(t=>{const row=document.createElement("div");row.className="v4-row";row.innerHTML=`<span>🎯 ${t.title}</span><b>+${t.coins} 🪙 · +${t.xp} XP</b>`;const done=(v4Data.claimed||[]).includes(t.id);const btn=document.createElement("button");btn.className="small-btn";btn.type="button";btn.disabled=done;btn.textContent=done?"รับแล้ว":"รับรางวัล";btn.addEventListener("click",async()=>{if(done)return;await awardV4(t.coins,t.xp,"ทำภารกิจสำเร็จ");await saveV4({claimed:[...(v4Data.claimed||[]),t.id]});renderQuests();});row.append(btn);box.append(row);});}
function startMemory(){const icons=["🍩","🐱","🌟","🍓","🎮","🐼","🍩","🐱","🌟","🍓","🎮","🐼"].sort(()=>Math.random()-.5);memoryDeck=icons;memoryOpen=[];memoryMatches=0;const box=$("memoryGame");box.replaceChildren();icons.forEach((icon,i)=>{const b=document.createElement("button");b.type="button";b.className="memory-tile";b.textContent="?";b.addEventListener("click",()=>{if(b.dataset.locked||memoryOpen.length===2||memoryOpen.some(x=>x.i===i))return;b.textContent=icon;memoryOpen.push({i,b,icon});if(memoryOpen.length===2){const [a,c]=memoryOpen;if(a.icon===c.icon){a.b.dataset.locked=c.b.dataset.locked="1";memoryMatches++;memoryOpen=[];setText("memoryStatus",`จับคู่ได้ ${memoryMatches}/6`);if(memoryMatches===6){setText("memoryStatus","เก่งมาก! ชนะแล้ว 🎉");awardV4(25,30,"ชนะเกมจับคู่").then(()=>renderQuests());}}else setTimeout(()=>{a.b.textContent=c.b.textContent="?";memoryOpen=[];},650);}});box.append(b);});setText("memoryStatus","จับคู่สัญลักษณ์ที่เหมือนกันให้ครบ 6 คู่");}
$("startMemory")?.addEventListener("click",()=>{startMemory();});
$("startReaction")?.addEventListener("click",()=>{const pad=$("reactionPad");if(reactionTimer)clearTimeout(reactionTimer);reactionReady=false;pad.classList.remove("ready");pad.textContent="รอสัญญาณสีเขียว...";reactionTimer=setTimeout(()=>{reactionReady=true;reactionStart=performance.now();pad.classList.add("ready");pad.textContent="กดเลย!";},1200+Math.random()*2500);pad.onclick=()=>{if(!reactionReady){if(reactionTimer){clearTimeout(reactionTimer);reactionTimer=null;}pad.textContent="เร็วไป! กดเริ่มใหม่";return;}const ms=Math.round(performance.now()-reactionStart);reactionReady=false;pad.classList.remove("ready");pad.textContent=`${ms} ms · ${ms<350?"ไวมาก!":"ทำได้ดี!"}`;awardV4(15,20,"จบเกมทดสอบความไว").then(()=>renderQuests());};});
$("petFeed")?.addEventListener("click",async()=>{if(v4Data.coins<10)return notify("ต้องมี 10 เหรียญเพื่อซื้ออาหาร");const pet={...v4Data.pet,happy:Math.min(100,(v4Data.pet.happy||70)+15),energy:Math.min(100,(v4Data.pet.energy||70)+5),level:(v4Data.pet.level||1)+((v4Data.pet.happy||70)>=90?1:0)};await saveV4({coins:v4Data.coins-10,pet});notify("สัตว์เลี้ยงมีความสุขขึ้นแล้ว!");});
$("petPlay")?.addEventListener("click",async()=>{const pet={...v4Data.pet,happy:Math.min(100,(v4Data.pet.happy||70)+10),energy:Math.max(0,(v4Data.pet.energy||70)-8)};await saveV4({pet});notify("เล่นกับสัตว์เลี้ยงแล้ว 💕");});
$("petRename")?.addEventListener("click",async()=>{const name=prompt("ตั้งชื่อสัตว์เลี้ยง (ไม่เกิน 20 ตัวอักษร)");if(name?.trim())await saveV4({pet:{...v4Data.pet,name:name.trim().slice(0,20)}});});
$("publishPost")?.addEventListener("click",async()=>{const input=$("postText"),textValue=input.value.trim();if(!textValue)return notify("พิมพ์ข้อความก่อนโพสต์");try{await addDoc(collection(db,"communityPosts"),{uid:currentUser.uid,name:currentUser.displayName||"สมาชิก DONUT",text:textValue,createdAt:serverTimestamp(),likes:0});input.value="";await loadCommunity();notify("โพสต์สำเร็จ");}catch(e){notify(friendlyError(e));}});
async function loadCommunity(){const box=$("communityFeed");if(!box)return;try{const q=query(collection(db,"communityPosts"),orderBy("createdAt","desc"),limit(25));const snaps=await getDocs(q);box.replaceChildren();snaps.forEach(s=>{const d=s.data(),row=document.createElement("article");row.className="feed-post";const title=document.createElement("b");title.textContent=d.name||"สมาชิก DONUT";const body=document.createElement("p");body.textContent=d.text||"";const like=document.createElement("button");like.type="button";like.className="small-btn";like.textContent=`♡ ถูกใจ ${d.likes||0}`;like.addEventListener("click",async()=>{try{await updateDoc(doc(db,"communityPosts",s.id),{likes:increment(1)});await loadCommunity();}catch(e){notify(friendlyError(e));}});row.append(title,body,like);box.append(row);});if(!snaps.size)box.textContent="ยังไม่มีโพสต์ เป็นคนแรกที่เริ่มแชร์ได้เลย";}catch(e){box.textContent="โหลดฟีดไม่ได้: "+friendlyError(e);}}
$("sendFriendRequest")?.addEventListener("click",async()=>{const uid=$("friendEmail").value.trim();if(!uid||uid===currentUser.uid)return notify("กรอกรหัสสมาชิก UID ของสมาชิกคนอื่น");try{const target=await getDoc(doc(db,"publicProfiles",uid));if(!target.exists()||target.data()?.isPublic!==true)return notify("ไม่พบโปรไฟล์สาธารณะของรหัสนี้");await setDoc(doc(db,"friendRequests",`${currentUser.uid}_${uid}`),{from:currentUser.uid,to:uid,fromName:currentUser.displayName||"สมาชิก",status:"pending",createdAt:serverTimestamp()});notify("ส่งคำขอเป็นเพื่อนแล้ว");$("friendEmail").value="";}catch(e){notify(friendlyError(e));}});
async function loadFriends(){const box=$("friendList");if(!box)return;try{const q=query(collection(db,"friendRequests"),where("to","==",currentUser.uid),where("status","==","pending"),limit(20));const snaps=await getDocs(q);box.replaceChildren();if(snaps.empty){box.textContent="ยังไม่มีคำขอเป็นเพื่อน";return;}snaps.forEach(s=>{const d=s.data(),row=document.createElement("div");row.className="v4-row";const label=document.createElement("span");label.textContent=`คำขอจาก ${d.fromName||"สมาชิก DONUT"}`;const accept=document.createElement("button");accept.type="button";accept.className="small-btn";accept.textContent="ยอมรับ";accept.addEventListener("click",async()=>{await updateDoc(doc(db,"friendRequests",s.id),{status:"accepted"});await loadFriends();notify("ยอมรับคำขอแล้ว");});const decline=document.createElement("button");decline.type="button";decline.className="small-btn";decline.textContent="ปฏิเสธ";decline.addEventListener("click",async()=>{await updateDoc(doc(db,"friendRequests",s.id),{status:"declined"});await loadFriends();});row.append(label,accept,decline);box.append(row);});}catch(e){box.textContent="โหลดคำขอเพื่อนไม่ได้: "+friendlyError(e);}}
async function loadLeaderboard(){const box=$("leaderboard");if(!box)return;try{const q=query(collection(db,"leaderboard"),orderBy("xp","desc"),limit(10));const snaps=await getDocs(q);box.replaceChildren();let i=0;snaps.forEach(s=>{i++;const d=s.data(),row=document.createElement("div");row.className="v4-row";row.textContent=`${i}. ${d.name||"สมาชิก DONUT"} — ${d.xp||0} XP`;box.append(row);});if(!snaps.size)box.textContent="กระดานอันดับจะเริ่มแสดงเมื่อมีสมาชิกส่งคะแนนขึ้นระบบ";}catch(e){box.textContent="ยังโหลดอันดับไม่ได้ กรุณาตรวจสอบ Firestore Rules";}}
