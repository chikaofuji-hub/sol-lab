// トップページの「海のようす」を表示します。
// ・日付・天気・波・水温: umi.json（毎朝、GitHubの自動処理が気象庁のデータから作ります）
// ・透明度・ひとこと: Googleスプレッドシート「Sol 海のようす（Web掲載用）」のいちばん下の行
//
// スプレッドシートは「リンクを知っている全員が閲覧可」になっているので、そのCSVを読みにいきます。
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1KUgm8roKWVTQeTlt8E11G4sXjCqrr2R2L3AL9cB-mzk/gviz/tq?tqx=out:csv&gid=0";

// 毎年の「海面利用の協議結果」（新島村のホームページ）のURLと、リンクに出す名前。
// 新しい年の結果が出たら、ここを書き換えてください。空のときは表示されません。
const RULES_URL = "";
const RULES_LABEL = "今年の海面利用の協議結果（新島村）";

(function () {
  if (RULES_URL) {
    const li = document.getElementById("rules-yearly");
    if (li) { const a = li.querySelector("a"); a.href = RULES_URL; a.textContent = RULES_LABEL; li.hidden = false; }
  }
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

  if (!document.getElementById("umi-date")) return;
  fetch("umi.json", { cache: "no-store" })
    .then(r => (r.ok ? r.json() : {}))
    .then(d => {
      set("weather", d.weather);
      set("wave", d.wave);
      if (d.water_temp) set("water_temp", d.water_temp + "℃");
      if (d.updated) set("date", d.updated + " の海");
    })
    .catch(() => {});

  if (!SHEET_CSV_URL) return;
  fetch(SHEET_CSV_URL, { cache: "no-store" })
    .then(r => (r.ok ? r.text() : ""))
    .then(t => {
      const rows = parseCSV(t);
      if (rows.length < 2) return;
      const last = rows[rows.length - 1]; // 1行目は見出し。いちばん下の行を使う
      const [visibility, comment] = last.map(x => (x || "").trim());
      set("visibility", visibility);
      set("comment", comment);
    })
    .catch(() => {});
})();
