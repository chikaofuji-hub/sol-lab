// トップページの「海のようす」を表示します。
// ・波と水温: umi.json（毎朝、GitHubの自動処理が気象庁のデータから作ります）
// ・天気・透明度・ひとこと: Googleスプレッドシート「Sol 海のようす（Web掲載用）」のいちばん下の行
//
// スプレッドシートを「ウェブに公開」（CSV）にしたら、そのURLを下の SHEET_CSV_URL に入れてください。
const SHEET_CSV_URL = "";

(function () {
  const set = (id, v) => { const e = document.getElementById("umi-" + id); if (e && v) e.textContent = v; };

  // 簡単なCSVの読み取り（ダブルクォート対応）
  const parseCSV = (text) => {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ""));
  };

  fetch("umi.json", { cache: "no-store" })
    .then(r => (r.ok ? r.json() : {}))
    .then(d => {
      set("wave", d.wave);
      if (d.water_temp) set("water_temp", d.water_temp + "℃");
      if (d.updated) set("date", d.updated + " 更新");
    })
    .catch(() => {});

  if (!SHEET_CSV_URL) return;
  fetch(SHEET_CSV_URL, { cache: "no-store" })
    .then(r => (r.ok ? r.text() : ""))
    .then(t => {
      const rows = parseCSV(t);
      if (rows.length < 2) return;
      const last = rows[rows.length - 1]; // 1行目は見出し。いちばん下の行を使う
      const [date, weather, visibility, comment] = last.map(x => (x || "").trim());
      if (date) set("date", date + " の海");
      set("weather", weather);
      set("visibility", visibility);
      set("comment", comment);
    })
    .catch(() => {});
})();
