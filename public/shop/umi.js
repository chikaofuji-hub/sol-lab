// トップページの「海のようす」を表示します。
// ・日付・天気・波・水温: umi.json（毎朝、GitHubの自動処理が気象庁のデータから作ります）
// ・透明度・ひとこと・ひとこと（英語）: Googleスプレッドシート「Sol 海のようす（Web掲載用）」のいちばん下の行
// 英語のページ（shop/en/）では、英語に直した天気・波と、「ひとこと（英語）」を出します。
//
// スプレッドシートは「リンクを知っている全員が閲覧可」になっているので、そのCSVを読みにいきます。
const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1KUgm8roKWVTQeTlt8E11G4sXjCqrr2R2L3AL9cB-mzk/gviz/tq?tqx=out:csv&gid=0";
// 「お知らせ」シート（同じスプレッドシートの2枚目）。トップのお知らせ欄に新しい順に5件まで出します。
const NEWS_CSV_URL = "https://docs.google.com/spreadsheets/d/1KUgm8roKWVTQeTlt8E11G4sXjCqrr2R2L3AL9cB-mzk/gviz/tq?tqx=out:csv&gid=1001";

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

  // ---- お知らせ（スプレッドシートの「お知らせ」シート: 日付・お知らせ・お知らせ（英語）・リンク・掲載の終わり） ----
  // 「掲載の終わり」に日付（例 2027-01-08）を書くと、その日（日本時間）が過ぎたら自動で出なくなる。空欄はずっと出る
  const expired = (v) => {
    const m = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/.exec(v || "");
    return !!m && Date.now() >= Date.UTC(+m[1], +m[2] - 1, +m[3] + 1) - 9 * 3600000;
  };
  const news = document.getElementById("news");
  if (news && NEWS_CSV_URL) {
    fetch(NEWS_CSV_URL, { cache: "no-store" })
      .then(r => (r.ok ? r.text() : ""))
      .then(t => {
        const rows = parseCSV(t).slice(1) // 1行目は見出し
          .map(r => r.map(x => (x || "").trim()))
          .filter(r => (EN ? r[2] : r[1]) && !expired(r[4]));
        if (!rows.length) return;
        const list = document.getElementById("news-list");
        rows.reverse().slice(0, 5).forEach(r => { // 下の行ほど新しい
          const li = document.createElement("li");
          const d = document.createElement("span");
          d.className = "news__date"; d.textContent = r[0];
          const body = document.createElement("span");
          body.className = "news__text"; body.textContent = EN ? r[2] : r[1];
          li.append(d, body);
          if (/^https:\/\//.test(r[3] || "")) {
            const a = document.createElement("a");
            a.href = r[3]; a.target = "_blank"; a.rel = "noopener noreferrer";
            a.className = "news__link"; a.textContent = EN ? "More" : "くわしく";
            li.append(a);
          }
          list.append(li);
        });
        news.hidden = false;
      })
      .catch(() => {});
  }

  // 前日の値を、同じ枠の下に小さく出す（例: 前日（12月21日）20.8℃）
  const fmtDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    const mo = +m[2], da = +m[3];
    return EN ? ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][mo - 1] + " " + da : mo + "月" + da + "日";
  };
  const prev = (id, iso, v) => {
    const dd = document.getElementById("umi-" + id);
    if (!dd || !v || !fmtDate(iso)) return;
    const p = document.createElement("dd");
    p.className = "umi__prev";
    p.textContent = EN ? "Previous day (" + fmtDate(iso) + "): " + v : "前日（" + fmtDate(iso) + "）" + v;
    dd.after(p);
  };

  // 期間があるお知らせは、data-until の日（日本時間）が過ぎたら隠す
  document.querySelectorAll("[data-until]").forEach(e => {
    if (Date.now() >= Date.parse(e.dataset.until + "T00:00:00+09:00") + 86400000) e.hidden = true;
  });
  if (!document.getElementById("umi-date")) return;
  const vis = document.getElementById("umi-visibility"); // 透明度は、シートに入っている日だけ出す
  if (vis) vis.parentElement.hidden = true;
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
      const y = d.yesterday || {};
      prev("weather", y.date, EN ? (y.weather_en || y.weather) : y.weather);
      prev("wave", y.date, EN ? (y.wave_en || y.wave) : y.wave);
      if (d.water_temp_prev) prev("water_temp", d.water_temp_prev_date, d.water_temp_prev + (EN ? " °C" : "℃"));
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
      if (vis && visibility) vis.parentElement.hidden = false;
      set("comment", EN ? commentEn : comment);
    })
    .catch(() => {});
})();

// Instagramの埋め込み枠に、読み上げ用の名前を付ける（見た目は変わらない）
(function () {
  var box = document.querySelector('.instagram-media');
  if (!box || !window.MutationObserver) return;
  var parent = box.parentNode;
  var name = document.documentElement.lang === 'en' ? 'Sol on Instagram' : 'SolのInstagram';
  function label() {
    parent.querySelectorAll('iframe:not([title])').forEach(function (f) { f.title = name; });
  }
  new MutationObserver(label).observe(parent, { childList: true, subtree: true });
  label();
})();
