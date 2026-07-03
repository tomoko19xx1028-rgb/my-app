import {
  getFirestore, collection, query, where, getDocs, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.0.0/firebase-firestore.js";
import { app } from "./firebaseConfig.js";

const db = getFirestore(app);

// ===============================
// ① 最新日付を取得
// ===============================
async function getLatestDate() {
  const planRef = collection(db, "daily_plan");
  const q = query(planRef, orderBy("date", "desc"), limit(1));
  const snap = await getDocs(q);

  if (snap.empty) return null;
  return snap.docs[0].data().date;
}

// ===============================
// ② 指定日付の daily_plan と daily_result を取得
// ===============================
async function getDataByDate(date) {
  const planRef = collection(db, "daily_plan");
  const resultRef = collection(db, "daily_result");

  const planQuery = query(planRef, where("date", "==", date));
  const resultQuery = query(resultRef, where("date", "==", date));

  const planSnap = await getDocs(planQuery);
  const resultSnap = await getDocs(resultQuery);

  return { planSnap, resultSnap };
}

// ===============================
// ③ 進捗計算
// ===============================
function calculateProgress(planSnap, resultSnap) {
  const planMap = {};
  const resultMap = {};

  planSnap.forEach(doc => {
    const d = doc.data();
    const key = `${d.store_name}_${d.product_name}`;
    planMap[key] = Number(d.planned_qty);
  });

  resultSnap.forEach(doc => {
    const d = doc.data();
    const key = `${d.store_name}_${d.product_name}`;
    resultMap[key] = Number(d.completed_qty || 0);
  });

  let totalPlan = 0;
  let totalDone = 0;

  for (const key in planMap) {
    totalPlan += planMap[key];
    totalDone += resultMap[key] || 0;
  }

  return { planMap, resultMap, totalPlan, totalDone };
}

// ===============================
// ④ 店舗別の残りアイテム数
// ===============================
function calculateStoreItems(planSnap, resultMap) {
  const storeItemCount = {};

  planSnap.forEach(doc => {
    const d = doc.data();
    const key = `${d.store_name}_${d.product_name}`;
    const remaining = Number(d.planned_qty) - (resultMap[key] || 0);

    if (remaining > 0) {
      if (!storeItemCount[d.store_name]) storeItemCount[d.store_name] = 0;
      storeItemCount[d.store_name] += 1;
    }
  });

  return storeItemCount;
}

// ===============================
// ⑤ 店舗別の残りパック数
// ===============================
function getItemsByStore(planSnap, resultMap, storeName) {
  const items = [];

  planSnap.forEach(doc => {
    const d = doc.data();
    if (d.store_name !== storeName) return;

    const key = `${d.store_name}_${d.product_name}`;
    const remaining = Number(d.planned_qty) - (resultMap[key] || 0);

    if (remaining > 0) {
      items.push({
        product: d.product_name,
        remaining: remaining
      });
    }
  });

  return items;
}

// ===============================
// ⑥ 画面表示（実績ゼロでも動く版）
// ===============================
async function main() {
  const latestDate = await getLatestDate();
  if (!latestDate) return;

  const { planSnap, resultSnap } = await getDataByDate(latestDate);

  // ★★★ 実績ゼロでも動く処理 ★★★
  const emptyResult = resultSnap.empty ? { forEach: () => {} } : resultSnap;

  const { planMap, resultMap, totalPlan, totalDone } =
    calculateProgress(planSnap, emptyResult);

  // 全体進捗
  const percent = totalPlan === 0 ? 0 : Math.round((totalDone / totalPlan) * 100);
  document.getElementById("progressFill").style.width = percent + "%";
  document.getElementById("progressText").textContent =
    `${percent}%（${totalDone} / ${totalPlan} パック）`;

  // 店舗別
  const storeItemCount = calculateStoreItems(planSnap, resultMap);
  const storeTable = document.querySelector("#storeTable tbody");
  storeTable.innerHTML = "";

  Object.keys(storeItemCount).forEach(store => {
    const tr = document.createElement("tr");
    tr.classList.add("clickable");
    tr.innerHTML = `
      <td>${store}</td>
      <td>${storeItemCount[store]}</td>
    `;
    tr.addEventListener("click", () =>
      showStoreDetail(store, planSnap, resultMap)
    );
    storeTable.appendChild(tr);
  });
}

function showStoreDetail(store, planSnap, resultMap) {
  const items = getItemsByStore(planSnap, resultMap, store);

  document.getElementById("detailTitle").textContent =
    `${store} の残りパック数`;

  const itemTable = document.querySelector("#itemTable tbody");
  itemTable.innerHTML = "";

  items.forEach(item => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.product}</td>
      <td>${item.remaining}</td>
    `;
    itemTable.appendChild(tr);
  });
}

main();
