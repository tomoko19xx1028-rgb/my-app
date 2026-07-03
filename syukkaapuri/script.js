document.getElementById('excelFile').addEventListener('change', handleFile, false);

async function handleFile(e) {
  const file = e.target.files[0];
  const reader = new FileReader();

  reader.onload = async (event) => {
    const data = new Uint8Array(event.target.result);
    const workbook = XLSX.read(data, { type: 'array' });

    console.log("Excel読み込み成功！");

    // ★ 読み込むシート名を指定（あなたのExcelに合わせた）
    const targetSheets = [
      "Ｓエフ並び替え",
      "Ｍ・Ｊ・ＣＯＯＰエフ"
    ];

    // ★ 日本時間で日付を作成
    const now = new Date();
    const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const dateStr = jst.toISOString().slice(0, 10);

    // ★ 指定したシートだけ読み込む
    for (const sheetName of targetSheets) {

      const sheet = workbook.Sheets[sheetName];
      if (!sheet) {
        console.warn(`シートが見つかりません: ${sheetName}`);
        continue;
      }

      const rows = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        raw: false,
        defval: ""
      });

      console.log(`シート読み込み: ${sheetName}`);
      console.log(rows);

      // 1行目はヘッダーなのでスキップ
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];

        if (!row || row.length < 11) continue;

        // ★ 正しい列番号（あなたのExcelに合わせた）
        const store_name   = row[3];  // D列
        const product_name = row[5];  // F列
        const planned_qty  = row[6];  // G列
        const plu_code     = row[10]; // K列

        // 空行スキップ
        if (!store_name || !product_name || !plu_code) continue;

        await addDoc(collection(db, "daily_plan"), {
          store_name: store_name,
          product_name: product_name,
          planned_qty: planned_qty,
          plu_code: plu_code,
          date: dateStr
        });
      }
    }

    console.log("Firestore へのアップロード完了！");
  };

  reader.readAsArrayBuffer(file);
}
