import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, deleteDoc, doc, onSnapshot, query, where, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// THAY BẰNG FIREBASE CONFIG CỦA BẠN
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const dealsRef = collection(db, "team_deals");

const loginSection = document.getElementById("loginSection");
const appSection = document.getElementById("appSection");
const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const loginError = document.getElementById("loginError");
const logoutBtn = document.getElementById("logoutBtn");
const userEmailEl = document.getElementById("userEmail");

const form = document.getElementById("dealForm");
const saveBtn = document.getElementById("saveBtn");
const tbody = document.getElementById("dealTableBody");
const filterMonth = document.getElementById("filterMonth");
const exportCsvBtn = document.getElementById("exportCsv");

document.getElementById("dealDate").valueAsDate = new Date();
filterMonth.value = new Date().toISOString().slice(0, 7);

let currentUser = null;
let unsubscribeDeals = null;
let allDeals = [];

const formatVnd = (n) => Number(n || 0).toLocaleString("vi-VN") + " ₫";

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function getFilteredDeals() {
  const month = filterMonth.value;
  return allDeals.filter((item) => !month || (item.dealDate || "").startsWith(month));
}

function render() {
  const rows = getFilteredDeals();

  const totalRevenue = rows
    .filter((r) => r.status === "Won")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const wonCount = rows.filter((r) => r.status === "Won").length;
  const errorCount = rows.filter((r) => r.status === "Error").length;
  const totalDemos = rows.reduce((sum, r) => sum + Number(r.demos || 0), 0);
  const convRate = rows.length ? Math.round((wonCount / rows.length) * 100) : 0;

  document.getElementById("kpiRevenue").textContent = formatVnd(totalRevenue);
  document.getElementById("kpiConversion").textContent = `${convRate}%`;
  document.getElementById("kpiErrors").textContent = String(errorCount);
  document.getElementById("kpiDemos").textContent = String(totalDemos);

  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td>${escapeHtml(r.dealDate || "")}</td>
      <td><strong>${escapeHtml(r.customerName)}</strong><br><small>${escapeHtml(r.phone || "")}</small></td>
      <td>${escapeHtml(r.ownerEmail || "")}</td>
      <td>${escapeHtml(r.status || "")}</td>
      <td>${formatVnd(r.amount)}</td>
      <td>${Number(r.demos || 0)}</td>
      <td>${escapeHtml(r.note || "")}</td>
      <td><button class="btn-del" data-id="${r.id}">Xóa</button></td>
    </tr>
  `).join("");
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  loginBtn.disabled = true;
  try {
    await signInWithEmailAndPassword(
      auth,
      document.getElementById("loginEmail").value.trim(),
      document.getElementById("loginPassword").value
    );
    loginForm.reset();
  } catch (err) {
    loginError.textContent = "Sai email hoặc mật khẩu.";
  } finally {
    loginBtn.disabled = false;
  }
});

logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (unsubscribeDeals) {
    unsubscribeDeals();
    unsubscribeDeals = null;
  }

  if (!user) {
    loginSection.hidden = false;
    appSection.hidden = true;
    allDeals = [];
    render();
    return;
  }

  loginSection.hidden = true;
  appSection.hidden = false;
  userEmailEl.textContent = user.email;

  const q = query(
    dealsRef,
    where("ownerUid", "==", user.uid),
    orderBy("createdAt", "desc")
  );

  unsubscribeDeals = onSnapshot(q, (snap) => {
    allDeals = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  saveBtn.disabled = true;
  try {
    await addDoc(dealsRef, {
      customerName: document.getElementById("customerName").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      ownerUid: currentUser.uid,
      ownerEmail: currentUser.email,
      status: document.getElementById("status").value,
      amount: Number(document.getElementById("amount").value || 0),
      demos: Number(document.getElementById("demos").value || 0),
      dealDate: document.getElementById("dealDate").value,
      note: document.getElementById("note").value.trim(),
      createdAt: Date.now()
    });
    form.reset();
    document.getElementById("dealDate").valueAsDate = new Date();
  } catch (err) {
    alert("Không thể lưu dữ liệu. Kiểm tra lại kết nối.");
  } finally {
    saveBtn.disabled = false;
  }
});

tbody.addEventListener("click", async (e) => {
  const id = e.target.dataset.id;
  if (!id || !confirm("Xóa bản ghi này?")) return;
  await deleteDoc(doc(db, "team_deals", id));
});

filterMonth.addEventListener("change", render);

exportCsvBtn.addEventListener("click", () => {
  const rows = getFilteredDeals();
  const header = ["Ngay", "KhachHang", "SDT", "TaiKhoan", "TrangThai", "DoanhSo", "Demo", "GhiChu"];
  const lines = [
    header.join(","),
    ...rows.map((r) => [
      r.dealDate, r.customerName, r.phone, r.ownerEmail, r.status, r.amount, r.demos, r.note
    ].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bao-cao-sales-${filterMonth.value || "all"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});
