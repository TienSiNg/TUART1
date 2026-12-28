import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// THAY BẰNG FIREBASE CONFIG CỦA BẠN
const firebaseConfig = {
  apiKey: "AIzaSyC6BoSrAYKcBwCXaGIAd3onxb4F47F3q08",
  authDomain: "fir-config-e6cca.firebaseapp.com",
  projectId: "fir-config-e6cca",
  storageBucket: "fir-config-e6cca.firebasestorage.app",
  messagingSenderId: "726387497980",
  appId: "1:726387497980:web:34f8fcf4a9dad8d5d03079",
  measurementId: "G-GYH96E01RF"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const dealsRef = collection(db, "team_deals");

const form = document.getElementById("dealForm");
const saveBtn = document.getElementById("saveBtn");
const tbody = document.getElementById("dealTableBody");
const filterOwner = document.getElementById("filterOwner");
const filterMonth = document.getElementById("filterMonth");
const exportCsvBtn = document.getElementById("exportCsv");

document.getElementById("dealDate").valueAsDate = new Date();
filterMonth.value = new Date().toISOString().slice(0, 7);

let allDeals = [];

const formatVnd = (n) => Number(n || 0).toLocaleString("vi-VN") + " ₫";

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function getFilteredDeals() {
  const owner = filterOwner.value;
  const month = filterMonth.value;
  return allDeals.filter((item) => {
    const matchOwner = owner === "ALL" || item.owner === owner;
    const matchMonth = !month || (item.dealDate || "").startsWith(month);
    return matchOwner && matchMonth;
  });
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
      <td>${escapeHtml(r.owner || "")}</td>
      <td>${escapeHtml(r.status || "")}</td>
      <td>${formatVnd(r.amount)}</td>
      <td>${Number(r.demos || 0)}</td>
      <td>${escapeHtml(r.note || "")}</td>
      <td><button class="btn-del" data-id="${r.id}">Xóa</button></td>
    </tr>
  `).join("");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  saveBtn.disabled = true;
  try {
    await addDoc(dealsRef, {
      customerName: document.getElementById("customerName").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      owner: document.getElementById("owner").value,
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
    alert("Không thể lưu dữ liệu. Kiểm tra lại firebaseConfig hoặc Firestore Rules.");
  } finally {
    saveBtn.disabled = false;
  }
});

tbody.addEventListener("click", async (e) => {
  const id = e.target.dataset.id;
  if (!id || !confirm("Xóa bản ghi này?")) return;
  await deleteDoc(doc(db, "team_deals", id));
});

filterOwner.addEventListener("change", render);
filterMonth.addEventListener("change", render);

exportCsvBtn.addEventListener("click", () => {
  const rows = getFilteredDeals();
  const header = ["Ngay", "KhachHang", "SDT", "Sales", "TrangThai", "DoanhSo", "Demo", "GhiChu"];
  const lines = [
    header.join(","),
    ...rows.map((r) => [
      r.dealDate, r.customerName, r.phone, r.owner, r.status, r.amount, r.demos, r.note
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

onSnapshot(query(dealsRef, orderBy("createdAt", "desc")), (snap) => {
  allDeals = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  render();
});
