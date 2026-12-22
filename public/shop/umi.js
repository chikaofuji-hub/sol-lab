// トップページの「海のようす」を表示します。
// ・日付・天気・波・水温: umi.json（毎朝、GitHubの自動処理が気象庁のデータから作ります）
// ・透明度・ひとこと・ひとこと（英語）: Googleスプレッドシート「Sol 海のようす（Web掲載用）」のいちばん下の行
// 英語のページ（shop/en/）では、英語に直した天気・波と、「ひとこと（英語）」を出します。
//
// スプレッドシートは「リンクを知っている全員が閲覧可」になっているので、そのCSVを読みにいきます。
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1KUgm8roKWVTQeTlt8E11G4sXjCqrr2R2L3AL9cB-mzk/gviz/tq?tqx=out:csv&gid=0";

const SCRIPT_SRC = document.currentScript ? document.currentScript.src : location.href;

(function () {
  const EN = (document.documentElement.lang || "").startsWith("en");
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
  fetch(new URL("umi.json", SCRIPT_SRC).href, { cache: "no-store" })
    .then(r => (r.ok ? r.json() : {}))
    .then(d => {
      if (EN) {
        set("weather", d.weather_en || d.weather);
        set("wave", d.wave_en || d.wave);
        if (d.water_temp) set("water_temp", d.water_temp + " °C");
        if (d.updated_en) set("date", "The sea on " + d.updated_en);
      } else {
        set("weather", d.weather);
        set("wave", d.wave);
        if (d.water_temp) set("water_temp", d.water_temp + "℃");
        if (d.updated) set("date", d.updated + " の海");
      }
    })
    .catch(() => {});

  if (!SHEET_CSV_URL) return;
  fetch(SHEET_CSV_URL, { cache: "no-store" })
    .then(r => (r.ok ? r.text() : ""))
    .then(t => {
      const rows = parseCSV(t);
      if (rows.length < 2) return;
      const last = rows[rows.length - 1]; // 1行目は見出し。いちばん下の行を使う
      const [visibility, comment, commentEn] = last.map(x => (x || "").trim());
      set("visibility", visibility);
      set("comment", EN ? commentEn : comment);
    })
    .catch(() => {});
})();
