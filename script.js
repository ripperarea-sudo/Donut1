
    import { initializeApp } from
    "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";

    import {
        getAuth,
        createUserWithEmailAndPassword,
        signInWithEmailAndPassword,
        signOut,
        onAuthStateChanged,
        updateProfile,
        sendPasswordResetEmail,
        setPersistence,
        browserLocalPersistence,
        browserSessionPersistence
    } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
    import { getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL } from
    "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
    import { getFirestore, doc, getDoc, setDoc } from
    "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

    // =================================
    // 1. FIREBASE CONFIGURATION
    // =================================

    // For Firebase JS SDK v7.20.0 and later, measurementId is optional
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

    // =================================
    // 2. HTML ELEMENTS
    // =================================

    const authPage = document.getElementById("authPage");
    const dashboard = document.getElementById("dashboard");

    const authForm = document.getElementById("authForm");
    const nameInput = document.getElementById("name");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");

    const nameGroup = document.getElementById("nameGroup");
    const authOptions = document.getElementById("authOptions");

    const submitBtn = document.getElementById("submitBtn");
    const submitText = document.getElementById("submitText");

    const authMessage = document.getElementById("authMessage");
    const switchMode = document.getElementById("switchMode");
    const switchLabel = document.getElementById("switchLabel");
    const authSubtitle = document.getElementById("authSubtitle");

    const togglePassword = document.getElementById("togglePassword");

    let isRegister = false;
    let currentUser = null;

    // =================================
    // 3. NOTIFICATION
    // =================================

    function notify(text) {
        const toast = document.getElementById("toast");

        toast.textContent = text;
        toast.classList.add("show");

        setTimeout(() => {
            toast.classList.remove("show");
        }, 2500);
    }

    // =================================
    // 4. SWITCH LOGIN / REGISTER
    // =================================

    switchMode.addEventListener("click", (e) => {
        e.preventDefault();

        isRegister = !isRegister;

        authForm.reset();
        authMessage.textContent = "";

        passwordInput.type = "password";
        togglePassword.classList.replace("bx-hide", "bx-show");

        if (isRegister) {
            nameGroup.classList.remove("hidden");
            nameInput.required = true;

            authOptions.classList.add("hidden");

            submitText.textContent = "สมัครสมาชิก";
            authSubtitle.textContent = "สร้างบัญชี DONUT ของคุณ";

            switchLabel.textContent = "มีบัญชีแล้ว?";
            switchMode.textContent = "เข้าสู่ระบบ";

        } else {
            nameGroup.classList.add("hidden");
            nameInput.required = false;

            authOptions.classList.remove("hidden");

            submitText.textContent = "เข้าสู่ระบบ";
            authSubtitle.textContent = "เข้าสู่ระบบเพื่อเริ่มต้นการเดินทาง";

            switchLabel.textContent = "ยังไม่มีบัญชี?";
            switchMode.textContent = "สมัครสมาชิก";
        }
    });

    // =================================
    // 5. SHOW / HIDE PASSWORD
    // =================================

    function togglePasswordVisibility() {
        const showing = passwordInput.type === "password";
        passwordInput.type = showing ? "text" : "password";
        togglePassword.classList.toggle("bx-show", !showing);
        togglePassword.classList.toggle("bx-hide", showing);
        togglePassword.setAttribute("aria-label", showing ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน");
    }

    togglePassword.addEventListener("click", togglePasswordVisibility);
    togglePassword.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            togglePasswordVisibility();
        }
    });

    // =================================
    // 6. LOGIN / REGISTER
    // =================================

    authForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const name = nameInput.value.trim();

        authMessage.textContent = "";
        authMessage.style.color = "";
        submitBtn.disabled = true;
        submitText.textContent = isRegister ? "กำลังสมัครสมาชิก..." : "กำลังเข้าสู่ระบบ...";

        try {

            const persistence = document.getElementById("remember").checked
                ? browserLocalPersistence
                : browserSessionPersistence;

            await setPersistence(auth, persistence);

            if (isRegister) {

                if (!name) {
                    throw new Error("กรุณากรอกชื่อสมาชิก");
                }

                const result = await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

                await updateProfile(result.user, {
                    displayName: name
                });

                notify("สมัครสมาชิก DONUT สำเร็จ!");

            } else {

                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

                notify("เข้าสู่ระบบสำเร็จ!");

            }

        } catch (error) {

            const errors = {
                "auth/email-already-in-use": "อีเมลนี้มีบัญชีอยู่แล้ว",
                "auth/invalid-email": "รูปแบบอีเมลไม่ถูกต้อง",
                "auth/weak-password": "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
                "auth/invalid-credential": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
                "auth/user-not-found": "ไม่พบบัญชีผู้ใช้",
                "auth/too-many-requests": "ลองเข้าสู่ระบบมากเกินไป กรุณารอสักครู่",
                "auth/network-request-failed": "ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้",
                "auth/operation-not-allowed": "Firebase ยังไม่ได้เปิดใช้งานวิธีเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน",
                "auth/invalid-api-key": "Firebase API Key ไม่ถูกต้อง กรุณาตรวจสอบการตั้งค่า",
                "auth/unauthorized-domain": "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication",
                "auth/email-not-found": "ไม่พบอีเมลนี้ในระบบ"
            };

            authMessage.textContent =
                errors[error.code] || error.message;

        } finally {

            submitBtn.disabled = false;
            submitText.textContent = isRegister ? "สมัครสมาชิก" : "เข้าสู่ระบบ";

        }
    });

    // =================================
    // 7. FORGOT PASSWORD
    // =================================

    document.getElementById("forgotPassword").addEventListener("click", async (e) => {

        e.preventDefault();

        const email = emailInput.value.trim();
        authMessage.style.color = "";

        if (!email) {
            authMessage.textContent = "กรุณากรอกอีเมลก่อน";
            return;
        }

        try {

            await sendPasswordResetEmail(auth, email);

            authMessage.style.color = "#86efac";
            authMessage.textContent = "ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว";

        } catch (error) {

            authMessage.style.color = "#fca5a5";
            authMessage.textContent =
                error.code === "auth/unauthorized-domain"
                    ? "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication"
                    : "ส่งอีเมลไม่สำเร็จ กรุณาตรวจสอบอีเมลและการตั้งค่า Firebase";

        }
    });

    // =================================
    // 8. CHANGE PAGE
    // =================================

    function openPage(page) {

        document.querySelectorAll(".page-section").forEach(section => {
            section.classList.add("hidden");
        });

        const target = document.getElementById(page + "Page");

        if (!target) return;

        target.classList.remove("hidden");

        document.querySelectorAll(".nav-item").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.page === page
            );
        });

        const titles = {
            home: "หน้าหลัก",
            profile: "โปรไฟล์ของฉัน",
            activity: "กิจกรรมของฉัน",
            settings: "ตั้งค่า",
            portfolio: "ผลงาน",
            payment: "ช่องทางการโอน",
            contact: "ช่องทางการติดต่อ",
            iphone18: "iPhone 18 Pro Max"
        };

        document.getElementById("pageTitle").textContent =
            titles[page] || "DONUT";
    }

    document.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            openPage(button.dataset.page);
        });
    });

    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", () => {
            openPage(button.dataset.go);
        });
    });

    // =================================
    // 9. SHOW MEMBER DASHBOARD
    // =================================

    function showDashboard(user) {

        currentUser = user;

        authPage.classList.add("hidden");
        dashboard.classList.remove("hidden");

        const name = user.displayName || "สมาชิก DONUT";

        document.getElementById("welcomeName").textContent = name;
        document.getElementById("sideName").textContent = name;

        document.getElementById("profileName").textContent = name;

        document.getElementById("profileEmail").textContent = user.email;
        document.getElementById("detailName").textContent = name;
        document.getElementById("detailEmail").textContent = user.email;

        const date = user.metadata.creationTime
            ? new Date(user.metadata.creationTime).toLocaleDateString("th-TH", {
                day: "numeric",
                month: "long",
                year: "numeric"
            })
            : "-";

        document.getElementById("joinDate").textContent = date;
        document.getElementById("detailDate").textContent = date;

        openPage("home");
        renderTasks();
        loadMemberData(user).catch(error => {
            console.error("โหลดข้อมูลสมาชิกไม่สำเร็จ", error);
            notify("โหลดข้อมูลบางส่วนไม่สำเร็จ กรุณาลองใหม่");
        });
    }

    // =================================
    // 10. AUTHENTICATION STATE
    // =================================

    onAuthStateChanged(auth, (user) => {

        if (user) {
            showDashboard(user);

        } else {
            currentUser = null;

            dashboard.classList.add("hidden");
            authPage.classList.remove("hidden");

            openPage("home");
        }
    });

    // =================================
    // 11. LOGOUT
    // =================================

    async function logout() {

        if (!currentUser) return;

        try {

            await signOut(auth);

            authForm.reset();
            authMessage.textContent = "";
            authMessage.style.color = "";

            isRegister = false;
            passwordInput.type = "password";
            togglePassword.classList.remove("bx-hide");
            togglePassword.classList.add("bx-show");

            nameGroup.classList.add("hidden");
            nameInput.required = false;
            authOptions.classList.remove("hidden");

            submitText.textContent = "เข้าสู่ระบบ";
            authSubtitle.textContent = "เข้าสู่ระบบเพื่อเริ่มต้นการเดินทาง";

            switchLabel.textContent = "ยังไม่มีบัญชี?";
            switchMode.textContent = "สมัครสมาชิก";

            notify("ออกจากระบบเรียบร้อยแล้ว");

        } catch (error) {
            notify("ออกจากระบบไม่สำเร็จ");
        }
    }

    document.getElementById("logoutBtn").addEventListener("click", logout);
    document.getElementById("settingLogout").addEventListener("click", logout);

    // =================================
    // 12. THEME SWITCH
    // =================================

    function toggleTheme() {

        document.body.classList.toggle("light");

        const light = document.body.classList.contains("light");

        localStorage.setItem("donutTheme", light ? "light" : "dark");

        document.querySelector("#themeBtn i").className =
            light ? "bx bx-moon" : "bx bx-sun";
    }

    if (localStorage.getItem("donutTheme") === "light") {
        document.body.classList.add("light");
        document.querySelector("#themeBtn i").className = "bx bx-moon";
    }

    document.getElementById("themeBtn").addEventListener("click", toggleTheme);
    document.getElementById("settingThemeBtn").addEventListener("click", toggleTheme);

    // =================================
    // 13. EDIT PROFILE NAME
    // =================================

    document.getElementById("editNameBtn").addEventListener("click", async () => {

        if (!currentUser) return;

        const newName = prompt("กรอกชื่อสมาชิกใหม่:");

        if (!newName || !newName.trim()) return;

        try {

            await updateProfile(currentUser, {
                displayName: newName.trim()
            });

            await currentUser.reload();

            showDashboard(auth.currentUser);
            notify("เปลี่ยนชื่อสำเร็จ!");

        } catch (error) {
            notify("เปลี่ยนชื่อไม่สำเร็จ");
        }
    });

    // =================================
    // 14. PERSONAL TASK LIST
    // =================================

    function taskStorageKey() {
        return currentUser
            ? "donutTasks_" + currentUser.uid
            : null;
    }

    function getTasks() {

        const key = taskStorageKey();

        if (!key) return [];

        try {
            return JSON.parse(localStorage.getItem(key)) || [];
        } catch {
            return [];
        }
    }

    function saveTasks(tasks) {
        const key = taskStorageKey();

        if (key) {
            localStorage.setItem(key, JSON.stringify(tasks));
        }
    }

    function renderTasks() {

        const list = document.getElementById("taskList");

        if (!currentUser) return;

        const tasks = getTasks();

        list.innerHTML = "";

        if (tasks.length === 0) {

            list.innerHTML =
                '<p class="empty">ยังไม่มีกิจกรรม เริ่มเพิ่มรายการแรกของคุณได้เลย!</p>';

            return;
        }

        tasks.forEach((task, index) => {

            const row = document.createElement("div");

            row.className = "task-row" + (task.done ? " done" : "");

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = task.done;

            checkbox.addEventListener("change", () => {
                const updated = getTasks();
                updated[index].done = checkbox.checked;
                saveTasks(updated);
                renderTasks();
            });

            const text = document.createElement("span");
            text.textContent = task.text;

            const remove = document.createElement("button");
            remove.innerHTML = '<i class="bx bx-trash"></i>';
            remove.title = "ลบกิจกรรม";

            remove.addEventListener("click", () => {
                const updated = getTasks();
                updated.splice(index, 1);
                saveTasks(updated);
                renderTasks();
            });

            row.append(checkbox, text, remove);
            list.appendChild(row);
        });
    }

    document.getElementById("addTask").addEventListener("click", () => {

        if (!currentUser) return;

        const input = document.getElementById("taskInput");
        const text = input.value.trim();

        if (!text) {
            notify("กรุณากรอกกิจกรรมก่อน");
            return;
        }

        const tasks = getTasks();

        tasks.push({
            text: text,
            done: false
        });

        saveTasks(tasks);

        input.value = "";

        renderTasks();
        notify("เพิ่มกิจกรรมเรียบร้อย!");
    });

    document.getElementById("taskInput").addEventListener("keydown", (e) => {

        if (e.key === "Enter") {
            document.getElementById("addTask").click();
        }

    });


    // =================================
    // 15. MEMBER PHOTOS + MEMBER SECTIONS
    // Firebase Storage stores images; Firestore stores their URLs and profile data.
    // =================================

    const imageStatus = document.getElementById("imageUploadStatus");
    const profilePhotoInput = document.getElementById("profilePhotoInput");
    const coverPhotoInput = document.getElementById("coverPhotoInput");
    const avatarFrameSelect = document.getElementById("avatarFrameSelect");
    const coverPreview = document.getElementById("coverPreview");
    let memberData = {};

    function memberDoc(user = currentUser) {
        if (!user) throw new Error("กรุณาเข้าสู่ระบบก่อน");
        return doc(db, "users", user.uid);
    }

    function setImageStatus(message, isError = false) {
        if (!imageStatus) return;
        imageStatus.textContent = message;
        imageStatus.style.color = isError ? "#fca5a5" : "var(--muted)";
    }

    function applyAvatarImage(url) {
        document.querySelectorAll(".avatar-frame").forEach(frame => {
            const img = frame.querySelector(".avatar-image");
            if (!img) return;
            if (url) {
                img.src = url;
                frame.classList.add("has-photo");
            } else {
                img.removeAttribute("src");
                frame.classList.remove("has-photo");
            }
        });
    }

    function applyCoverImage(url) {
        if (!coverPreview) return;
        if (url) {
            coverPreview.style.backgroundImage = `linear-gradient(0deg,rgba(5,5,15,.2),rgba(5,5,15,.05)),url("${url}")`;
            coverPreview.classList.add("has-cover");
            coverPreview.querySelector("span").textContent = "รูปหน้าปกของคุณ";
        } else {
            coverPreview.style.backgroundImage = "";
            coverPreview.classList.remove("has-cover");
            coverPreview.querySelector("span").textContent = "ตัวอย่างรูปหน้าปก";
        }
    }

    function applyFrame(frameName = "neon") {
        const allowed = ["neon", "gold", "ice", "galaxy"];
        const safeFrame = allowed.includes(frameName) ? frameName : "neon";
        document.querySelectorAll(".avatar-frame").forEach(el => {
            el.classList.remove("frame-neon", "frame-gold", "frame-ice", "frame-galaxy");
            el.classList.add(`frame-${safeFrame}`);
        });
        if (avatarFrameSelect) avatarFrameSelect.value = safeFrame;
    }

    async function resizeImage(file, maxEdge = 1600, quality = 0.82) {
        if (!file || !file.type.startsWith("image/")) throw new Error("กรุณาเลือกไฟล์รูปภาพ");
        if (file.size > 12 * 1024 * 1024) throw new Error("รูปมีขนาดเกิน 12 MB");
        const source = await createImageBitmap(file);
        const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        source.close?.();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (!blob) throw new Error("แปลงรูปภาพไม่สำเร็จ");
        return blob;
    }

    async function uploadMemberImage(file, kind) {
        if (!currentUser) throw new Error("กรุณาเข้าสู่ระบบก่อน");
        const blob = await resizeImage(file, kind === "avatar" ? 700 : 1800, 0.82);
        const path = `users/${currentUser.uid}/${kind}/${Date.now()}.jpg`;
        const target = storageRef(storage, path);
        const task = uploadBytesResumable(target, blob, { contentType: "image/jpeg" });

        const snapshot = await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                task.cancel();
                reject(new Error("อัปโหลดใช้เวลานานเกินไป กรุณาตรวจสอบอินเทอร์เน็ตและ Storage Rules"));
            }, 90000);
            task.on("state_changed", snap => {
                const percent = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
                setImageStatus(`กำลังอัปโหลดรูป ${percent}% ...`);
            }, error => {
                clearTimeout(timeout);
                reject(error);
            }, () => {
                clearTimeout(timeout);
                resolve(task.snapshot);
            });
        });
        return await getDownloadURL(snapshot.ref);
    }

    async function loadMemberData(user) {
        const snap = await getDoc(memberDoc(user));
        memberData = snap.exists() ? snap.data() : {};
        applyAvatarImage(memberData.avatarUrl || "");
        applyCoverImage(memberData.coverUrl || "");
        applyFrame(memberData.avatarFrame || "neon");
        const payment = memberData.payment || {};
        ["paymentBank", "paymentName", "paymentNumber", "paymentNote"].forEach(id => {
            const el = document.getElementById(id);
            const key = id.replace("payment", "").toLowerCase();
            if (el) el.value = payment[key] || "";
        });
        const contacts = memberData.contacts || {};
        document.getElementById("contactFacebook").value = contacts.facebook || "";
        document.getElementById("contactLine").value = contacts.line || "";
        document.getElementById("contactInstagram").value = contacts.instagram || "";
        renderPortfolio(memberData.portfolio || []);
        renderContactPreview(contacts);
    }

    async function saveMemberData(patch) {
        if (!currentUser) throw new Error("กรุณาเข้าสู่ระบบก่อน");
        await setDoc(memberDoc(), { ...patch, updatedAt: new Date().toISOString() }, { merge: true });
        memberData = { ...memberData, ...patch };
    }

    async function handleImageSelection(input, kind) {
        const file = input.files?.[0];
        if (!file) return;
        input.disabled = true;
        setImageStatus("กำลังเตรียมรูปภาพ...");
        try {
            const url = await uploadMemberImage(file, kind);
            const field = kind === "avatar" ? "avatarUrl" : "coverUrl";
            await saveMemberData({ [field]: url });
            if (kind === "avatar") applyAvatarImage(url);
            else applyCoverImage(url);
            setImageStatus("บันทึกรูปเรียบร้อยแล้ว");
            notify(kind === "avatar" ? "เปลี่ยนรูปโปรไฟล์สำเร็จ" : "เปลี่ยนรูปหน้าปกสำเร็จ");
        } catch (error) {
            console.error("Image upload error", error);
            const message = error.code === "storage/unauthorized"
                ? "ไม่มีสิทธิ์อัปโหลดรูป กรุณาตรวจสอบ Firebase Storage Rules"
                : error.code === "storage/bucket-not-found"
                    ? "ยังไม่ได้เปิดใช้งาน Firebase Storage หรือกำหนด Bucket ไม่ถูกต้อง"
                    : error.message || "อัปโหลดรูปไม่สำเร็จ";
            setImageStatus(message, true);
            notify(message);
        } finally {
            input.disabled = false;
            input.value = "";
        }
    }

    profilePhotoInput?.addEventListener("change", () => handleImageSelection(profilePhotoInput, "avatar"));
    coverPhotoInput?.addEventListener("change", () => handleImageSelection(coverPhotoInput, "cover"));
    avatarFrameSelect?.addEventListener("change", async () => {
        if (!currentUser) return;
        applyFrame(avatarFrameSelect.value);
        try {
            await saveMemberData({ avatarFrame: avatarFrameSelect.value });
            notify("บันทึกกรอบโปรไฟล์แล้ว");
        } catch (error) {
            notify("บันทึกกรอบไม่สำเร็จ: " + (error.message || "ลองใหม่อีกครั้ง"));
        }
    });

    function renderPortfolio(items) {
        const list = document.getElementById("portfolioList");
        if (!list) return;
        list.replaceChildren();
        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "empty";
            empty.textContent = "ยังไม่มีผลงาน";
            list.append(empty);
            return;
        }
        items.forEach((item, index) => {
            const card = document.createElement("article");
            card.className = "portfolio-item";
            const title = document.createElement("h4");
            title.textContent = item.title;
            const description = document.createElement("p");
            description.textContent = item.description || "";
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "small-btn danger";
            remove.textContent = "ลบผลงาน";
            remove.addEventListener("click", async () => {
                const updated = (memberData.portfolio || []).filter((_, i) => i !== index);
                try { await saveMemberData({ portfolio: updated }); renderPortfolio(updated); notify("ลบผลงานแล้ว"); }
                catch (error) { notify("ลบไม่สำเร็จ: " + error.message); }
            });
            card.append(title, description, remove);
            list.append(card);
        });
    }

    document.getElementById("addPortfolioBtn")?.addEventListener("click", async () => {
        const titleInput = document.getElementById("portfolioTitle");
        const descriptionInput = document.getElementById("portfolioDescription");
        const title = titleInput.value.trim();
        if (!title) return notify("กรุณากรอกชื่อผลงาน");
        const items = [...(memberData.portfolio || []), { title, description: descriptionInput.value.trim(), createdAt: new Date().toISOString() }];
        try {
            await saveMemberData({ portfolio: items });
            renderPortfolio(items);
            titleInput.value = ""; descriptionInput.value = "";
            notify("เพิ่มผลงานเรียบร้อย");
        } catch (error) { notify("บันทึกผลงานไม่สำเร็จ: " + error.message); }
    });

    document.getElementById("savePaymentBtn")?.addEventListener("click", async () => {
        const payment = {
            bank: document.getElementById("paymentBank").value.trim(),
            name: document.getElementById("paymentName").value.trim(),
            number: document.getElementById("paymentNumber").value.trim(),
            note: document.getElementById("paymentNote").value.trim()
        };
        try { await saveMemberData({ payment }); notify("บันทึกช่องทางการโอนแล้ว"); }
        catch (error) { notify("บันทึกไม่สำเร็จ: " + error.message); }
    });

    function renderContactPreview(contacts = {}) {
        const preview = document.getElementById("contactPreview");
        if (!preview) return;
        preview.replaceChildren();
        const entries = [
            ["Facebook", contacts.facebook], ["LINE", contacts.line], ["Instagram", contacts.instagram]
        ].filter(([, value]) => value);
        entries.forEach(([label, value]) => {
            const row = document.createElement("p");
            row.textContent = `${label}: ${value}`;
            preview.append(row);
        });
    }

    document.getElementById("saveContactBtn")?.addEventListener("click", async () => {
        const contacts = {
            facebook: document.getElementById("contactFacebook").value.trim(),
            line: document.getElementById("contactLine").value.trim(),
            instagram: document.getElementById("contactInstagram").value.trim()
        };
        try { await saveMemberData({ contacts }); renderContactPreview(contacts); notify("บันทึกช่องทางติดต่อแล้ว"); }
        catch (error) { notify("บันทึกไม่สำเร็จ: " + error.message); }
    });
