// レンタル予約の申し込みフォーム。送り先は Google Apps Script（お店のスプレッドシートに付けたもの）です。
// 設定が終わったら、下の ENDPOINT にウェブアプリのURLを入れます。
(() => {
    const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzM2etFzy5E9wbYz4CeBnVTDRSQjyuhvaFp_WkBsNyyic0J7AkxHrgmVmjt-btrtyKs/exec';
    // 英語のページ（shop/en/reserve.html）でも同じ処理を使い、出す言葉だけを切り替える
    const EN = document.documentElement.lang === 'en';
    const t = (ja, en) => (EN ? en : ja);
    const money = (n) => (EN ? `¥${n.toLocaleString('en-US')}` : `${n.toLocaleString('ja-JP')}円`);
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const SET_FROM = '2027-03-01'; // 3点セットの料金が始まる日（Code.gs と同じにする）
    const ITEMS = [
        { id: 'set', price: 3000, en: '3-item set', label: t('3点セット 3,000円', '3-item set ¥3,000'), sub: t('マスク・シュノーケル＋フィン＋ライフジャケット（2027年3月1日から）', 'Mask & snorkel + fins + life jacket (from March 1, 2027)') },
        { id: 'mask', price: 1100, en: 'Mask & snorkel', label: t('マスク・シュノーケル 1,100円', 'Mask & snorkel ¥1,100') },
        { id: 'fin', price: 1100, en: 'Fins', label: t('フィン 1,100円', 'Fins ¥1,100') },
        { id: 'jacket', price: 1100, en: 'Life jacket', label: t('ライフジャケット 1,100円', 'Life jacket ¥1,100') },
        { id: 'boots', price: 880, en: 'Fin boots', label: t('フィンブーツ 880円', 'Fin boots ¥880'), sub: t('ブーツが必要なフィンをご希望の場合', 'If you would like fins that need boots') },
    ];
    const MAX_DAYS = 14; // 1回の予約で選べる日数（Code.gs と同じにする）
    const EXTRAS = { float1: 1100, float2: 1650, holder: 330, speaker: 1100, battery: 330, tent: 2200 }; // Code.gs と同じにする
    const SIZES = { height: [t('身長', 'Height'), 50, 230], weight: [t('体重', 'Weight'), 8, 200], foot: [t('足のサイズ', 'Foot size'), 12, 35] };
    const $ = (id) => document.getElementById(id);
    const form = $('rsv'), people = $('people'), error = $('form-error');
    const extraInputs = [...form.querySelectorAll('[data-extra]')];
    const HALF = /^[\x20-\x7e]*$/; // 半角の英数字と記号だけ
    const TYPO = ['gmail.con', 'gmail.co', 'gmial.com', 'gmai.com', 'yahoo.co.j', 'yahoo.co.p', 'icloud.con', 'icloud.co', 'docomo.ne.j', 'ezweb.ne.j'];

    // ---- 1項目ずつの確かめ（問題がなければ ''） ----
    const rules = {
        name: (v) => (!v ? t('お名前を入力してください。', 'Please enter your name.') : /https?:|www\./i.test(v) ? t('お名前にURLは入れられません。', 'Your name cannot contain a web address.') : ''),
        email: (v) => {
            if (!v) return t('メールアドレスを入力してください。', 'Please enter your email address.');
            if (!HALF.test(v)) return t('メールアドレスは半角で入力してください。', 'Please use half-width characters for your email address.');
            const ok = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(v) && !/\.\.|^\.|\.@/.test(v);
            if (!ok || TYPO.includes(v.split('@')[1].toLowerCase())) return t('メールアドレスが正しくありません。もう一度確かめてください。', 'This email address does not look right. Please check it.');
            return '';
        },
        tel: (v) => {
            if (!v) return t('電話番号を入力してください。', 'Please enter your phone number.');
            if (!HALF.test(v)) return t('電話番号は半角で入力してください。', 'Please use half-width characters for your phone number.');
            const n = v.replace(/\D/g, '').length;
            return /^\+?[0-9][0-9 -]*$/.test(v) && n >= 10 && n <= 15 ? '' : t('電話番号が正しくありません。もう一度確かめてください。', 'Please check your phone number. Use 10 to 15 digits; spaces, hyphens and a leading + are fine.');
        },
    };
    function show(el, msg) { el.textContent = msg; el.hidden = !msg; }
    function checkField(id) { const msg = rules[id]($(id).value.trim()); show($(`${id}-err`), msg); return msg; }
    Object.keys(rules).forEach((id) => {
        $(id).addEventListener('blur', () => checkField(id));
        // 全角はその場で知らせる（書き方の間違いは、入力し終えてから）
        $(id).addEventListener('input', () => { if (!$(`${id}-err`).hidden || (id !== 'name' && !HALF.test($(id).value))) checkField(id); });
    });

    function sizeError(k, v) {
        const [label, min, max] = SIZES[k];
        if (!v) return '';
        if (!HALF.test(v)) return t(`${label}は半角の数字で入力してください。`, `${label}: please use half-width numbers.`);
        return /^\d+(\.\d)?$/.test(v) && Number(v) >= min && Number(v) <= max ? '' : t(`${label}の数字を確かめてください。`, `${label}: please check the number.`);
    }
    function extraError() {
        const bad = extraInputs.find((i) => i.value && !/^([0-9]|1[0-9]|20)$/.test(i.value));
        if (bad) return t('個数は半角の数字（0〜20）で入力してください。', 'Please enter quantities as numbers from 0 to 20.');
        const over = extraInputs.find((i) => Number(i.value) > available(i.dataset.extra));
        if (!over) return '';
        const id = over.dataset.extra;
        return t(`${NAMES[id]}は、${picked().length > 1 ? '選んだ日は' : picked().length ? 'この日は' : '1日'}${available(id)}つまでです。`, `${NAMES[id]}: up to ${available(id)} ${picked().length > 1 ? 'on your selected dates' : picked().length ? 'on this date' : 'per day'}.`);
    }

    const jstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // お店（日本）の今日
    $('date').min = jstToday();
    // 2ヶ月先まで（船の予約に合わせる。Code.gs の MAX_MONTHS と同じにする）
    const maxDate = (today) => {
        const [y, m, d] = today.split('-').map(Number);
        const last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate();
        return new Date(Date.UTC(y, m + 1, Math.min(d, last))).toISOString().slice(0, 10);
    };
    $('date').max = maxDate(jstToday());
    const FAR = t('ご利用日は2ヶ月先までの日を選んでください。', 'Please choose a date within the next two months.');

    // お休みと貸し出し時間。いつもの設定（Code.gs と同じにする）。管理画面で変えた分は、下で読み込む
    const DEFAULT_WEEKLY = { 1: [3, 4], 2: [3, 4], 3: [4], 4: [4], 5: [4], 6: [4], 7: [4], 8: [4], 9: [4], 10: [4], 11: [3, 4], 12: [3, 4] };
    // 11月〜2月は 11:00〜15:00（Code.gs と同じにする）
    const usual = (v) => ([11, 12, 1, 2].includes(Number(v.slice(5, 7))) ? ['11:00', '15:00'] : ['9:00', '16:00']);
    let schedule = window.solSchedule || { weekly: DEFAULT_WEEKLY, days: {} };
    const mins = (t) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
    // その日の受け取りできる時間 [最初, 最後]。お休みなら null
    function hoursFor(v) {
        const day = schedule.days[v];
        if (day) return day.off ? null : [day.from, day.to];
        return (schedule.weekly[Number(v.slice(5, 7))] || []).includes(new Date(v + 'T00:00:00').getDay()) ? null : usual(v);
    }
    const OFF = t('この日はお休みです。ほかの日を選んでください。', 'We are closed on this day. Please choose another date.');
    // 選んだ日（古い順・重なりは1つに）
    const dateInputs = () => [$('date'), ...$('more-dates').querySelectorAll('input')];
    const picked = () => [...new Set(dateInputs().map((i) => i.value).filter(Boolean))].sort();
    const short = (v) => (EN ? `${MONTHS[Number(v.slice(5, 7)) - 1]} ${Number(v.slice(8, 10))}` : `${Number(v.slice(5, 7))}/${Number(v.slice(8, 10))}`);
    // 受け取りの時間は毎日同じ。選んだ全部の日で受け取れる時間だけを出す
    function fillTimes() {
        const list = picked();
        const ranges = list.map(hoursFor).filter(Boolean);
        if (!ranges.length) ranges.push(usual(list[0] || jstToday()));
        const from = ranges.map((r) => r[0]).reduce((a, b) => (mins(b) > mins(a) ? b : a));
        const to = ranges.map((r) => r[1]).reduce((a, b) => (mins(b) < mins(a) ? b : a));
        const own = list.some((v) => schedule.days[v] && !schedule.days[v].off);
        const differ = ranges.some((r) => r.join() !== ranges[0].join());
        const before = $('time').value;
        $('time').length = 1;
        for (let m = mins(from); m <= mins(to); m += 30) {
            const t = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
            $('time').add(new Option(t, t));
        }
        $('time').value = [...$('time').options].some((o) => o.value === before) ? before : '';
        const whose = list.length > 1 ? t('選んだ日', 'your selected dates') : t('この日', 'this date');
        show($('time-note'), mins(from) > mins(to) ? t('選んだ日の受け取りの時間が重なりません。日ごとに分けてお申し込みください。', 'The pick-up hours of your selected dates do not overlap. Please book each day separately.') : own || differ ? t(`${whose}の受け取りは ${from}〜${to} です。`, `Pick-up hours for ${whose}: ${from}-${to}.`) : '');
    }
    // 「定休日: 木曜日（11・12・1・2月は水・木曜日）」の一文
    function showHolidays() {
        if (EN) return showHolidaysEn();
        const groups = new Map();
        [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].forEach((m) => {
            const days = (schedule.weekly[m] || []).map((w) => '日月火水木金土'[w]).join('・');
            if (days) groups.set(days, [...(groups.get(days) || []), m]);
        });
        const part = ([days, months]) => `${months.join('・')}月は${days}曜日`;
        // どの月にもお休みがあるときは、月数がいちばん多い曜日を先に書き、ほかの月をかっこに入れる
        const [main, ...rest] = [...groups].sort((a, b) => b[1].length - a[1].length);
        const everyMonth = [...groups.values()].flat().length === 12;
        const text = everyMonth ? `${main[0]}曜日${rest.length ? `（${rest.map(part).join('、')}）` : ''}` : [...groups].map(part).join('、');
        show($('holiday-note'), text ? `定休日: ${text}` : '');
    }
    // "Closed: Thursdays (Wednesdays and Thursdays in Nov, Dec, Jan, Feb)"
    function showHolidaysEn() {
        const groups = new Map();
        [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].forEach((m) => {
            const days = (schedule.weekly[m] || []).map((w) => `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][w]}s`).join(' and ');
            if (days) groups.set(days, [...(groups.get(days) || []), m]);
        });
        const part = ([days, months]) => `${days} in ${months.map((m) => MONTHS[m - 1]).join(', ')}`;
        const [main, ...rest] = [...groups].sort((a, b) => b[1].length - a[1].length);
        const everyMonth = [...groups.values()].flat().length === 12;
        const text = everyMonth ? `${main[0]}${rest.length ? ` (${rest.map(part).join('; ')})` : ''}` : [...groups].map(part).join('; ');
        show($('holiday-note'), text ? `Closed: ${text}` : '');
    }
    const SEA = t('この日は受付を停止しています。ほかの日を選んでください。', 'We are not taking bookings for this day. Please choose another date.');
    let stopped = window.solClosed || []; // 欠航などで受付を止めている日
    const dateWarn = (v) => (v > $('date').max ? FAR : v && !hoursFor(v) ? OFF : stopped.includes(v) ? SEA : '');
    // 選んだ日のうち、受けられない日があれば、その理由
    function dateProblem() {
        const values = dateInputs().map((i) => i.value).filter(Boolean);
        if (new Set(values).size !== values.length) return t('同じ日が2回選ばれています。', 'The same date is selected twice.');
        const bad = picked().find(dateWarn);
        return !bad ? '' : values.length > 1 ? `${short(bad)}: ${dateWarn(bad)}` : dateWarn(bad);
    }
    const showDateWarn = () => show($('date-warn'), dateProblem());
    // 1日に貸せる数（在庫）。ここにない器材は上限なし。お店の設定は下で読み込む
    const NAMES = { float1: t('浮き輪（1,100円）', 'Swim ring (¥1,100)'), float2: t('浮き輪（1,650円）', 'Swim ring (¥1,650)'), holder: t('携帯ホルダー', 'Phone holder'), speaker: t('Bluetoothスピーカー', 'Bluetooth speaker'), battery: t('モバイルバッテリー', 'Power bank'), tent: t('日よけテント', 'Sun shade tent') };
    let stock = window.solStock || { tent: 1 };
    let left = window.solLeft || {}; // 予約が入っている日の残りの数
    const limited = (id) => Object.prototype.hasOwnProperty.call(stock, id);
    // 選んだ全部の日で借りられる数（上限がなければ Infinity）
    function available(id) {
        if (!limited(id)) return Infinity;
        return Math.min(stock[id], ...picked().map((v) => (left[id] && v in left[id] ? left[id][v] : stock[id])));
    }
    function refreshStock() {
        const notes = [];
        extraInputs.forEach((input) => {
            const id = input.dataset.extra;
            const none = available(id) <= 0;
            input.disabled = none;
            if (!none) return;
            input.value = '0';
            const full = picked().filter((v) => left[id] && left[id][v] <= 0);
            notes.push(stock[id] === 0 ? t(`${NAMES[id]}は、いまは貸し出していません。`, `${NAMES[id]}: not available at the moment.`) : t(`${picked().length > 1 ? full.map(short).join('・') : 'この日'}の${NAMES[id]}は、予約で埋まっています。`, `${NAMES[id]}: fully booked ${picked().length > 1 ? `on ${full.map(short).join(', ')}` : 'on this date'}.`));
        });
        show($('stock-note'), notes.join('\n'));
        const limits = Object.keys(NAMES).filter((id) => limited(id) && stock[id] > 0).map((id) => t(`${NAMES[id]} ${stock[id]}つ`, `${NAMES[id]}: ${stock[id]}`));
        show($('stock-info'), limits.length ? t(`1日にお貸しできる数: ${limits.join('、')}まで`, `Maximum per day: ${limits.join(', ')}`) : '');
    }
    // お店の設定（止めている日・お休み・在庫）を読み込む
    const load = () => fetch(`${ENDPOINT}?closed=1`).then((r) => r.json()).then((o) => {
        stopped = o.closed || [];
        if (o.weekly) schedule = { weekly: o.weekly, days: o.days || {} };
        if (o.stock) { stock = o.stock; left = o.left || {}; }
        fillTimes(); showHolidays(); showDateWarn(); refresh();
    }).catch(() => {});
    if (ENDPOINT) load();
    fillTimes();
    showHolidays();
    const setClosed = () => picked().length > 0 && picked()[0] < SET_FROM; // 3点セットの料金が始まる前
    function onDates() {
        fillTimes();
        showHolidays();
        showDateWarn();
        $('add-date').hidden = dateInputs().length >= MAX_DAYS;
        refresh();
        show($('extra-err'), extraError());
    }
    $('date').addEventListener('change', onDates);
    // 日付の欄はブラウザの言語で出る（日本語のブラウザでは「年/月/日」）。英語のページでは、上に英語の表示を重ねる
    function dressDate(input) {
        if (!EN) return;
        const box = document.createElement('span');
        const text = document.createElement('span');
        box.className = 'datebox';
        text.className = 'datebox__text';
        text.setAttribute('aria-hidden', 'true');
        input.before(box);
        box.append(input, text);
        const paint = () => {
            const d = input.value && new Date(`${input.value}T00:00:00`);
            text.textContent = d ? `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : 'Select a date';
        };
        input.addEventListener('input', paint);
        input.addEventListener('change', paint);
        input.addEventListener('click', () => { try { input.showPicker(); } catch (e) { /* 使えないブラウザでは、そのまま */ } });
        // キーボードで打つときは、もとの表示を見せる
        input.addEventListener('keydown', (e) => { if (/^(\d|Arrow(Up|Down))$/.test(e.key)) box.classList.add('datebox--typing'); });
        input.addEventListener('blur', () => { box.classList.remove('datebox--typing'); paint(); });
        window.addEventListener('pageshow', paint); // 戻るボタンで欄の中身が戻ったとき
        paint();
    }
    dressDate($('date'));

    function addDate() {
        if (dateInputs().length >= MAX_DAYS) return;
        const row = document.createElement('div');
        row.className = 'moredate';
        row.innerHTML = `<label>${t('追加の日', 'Another date')}<input type="date"></label><button type="button" class="person__del">${t('削除', 'Remove')}</button>`;
        const input = row.querySelector('input');
        input.min = $('date').min;
        input.max = $('date').max;
        // 次の日を入れておく（お休みや受付停止の日なら、空のまま）
        const last = picked().pop();
        if (last) {
            const next = new Date(Date.parse(`${last}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
            if (!dateWarn(next)) input.value = next;
        }
        input.addEventListener('change', onDates);
        dressDate(input);
        row.querySelector('button').addEventListener('click', () => { row.remove(); onDates(); });
        $('more-dates').append(row);
        onDates();
    }
    $('add-date').addEventListener('click', addDate);

    function addPerson() {
        if (people.children.length >= 10) return;
        const box = document.createElement('div');
        box.className = 'person';
        box.innerHTML = `<p class="person__title"><span></span><button type="button" class="person__del">${t('削除', 'Remove')}</button></p>
            <div class="person__sizes">
                ${Object.entries(SIZES).map(([k, [label]]) => `<label>${label}${t('（', ' (')}${k === 'weight' ? 'kg' : 'cm'}${t('）', ')')}<input type="text" inputmode="decimal" maxlength="5" data-k="${k}"></label>`).join('')}
            </div>
            <p class="form__warn person__err" role="alert" hidden></p>
            <p class="person__q">${t('借りるもの', 'Items to rent')}</p>
            <div class="person__items">${ITEMS.map((i) => `<label class="check"><input type="checkbox" value="${i.id}"><span>${i.label}${i.sub ? `<small>${i.sub}</small>` : ''}</span></label>`).join('')}</div>`;
        box.querySelector('.person__del').addEventListener('click', () => { box.remove(); number(); refresh(); });
        box.querySelectorAll('[data-k]').forEach((i) => i.addEventListener('input', () => {
            const msg = [...box.querySelectorAll('[data-k]')].map((x) => (HALF.test(x.value) ? '' : sizeError(x.dataset.k, x.value))).find(Boolean) || '';
            show(box.querySelector('.person__err'), msg);
        }));
        box.querySelectorAll('[data-k]').forEach((i) => i.addEventListener('blur', () => {
            const msg = [...box.querySelectorAll('[data-k]')].map((x) => sizeError(x.dataset.k, x.value.trim())).find(Boolean) || '';
            show(box.querySelector('.person__err'), msg);
        }));
        box.querySelectorAll('.person__items input').forEach((c) => c.addEventListener('change', refresh));
        people.append(box);
        number();
        refresh();
    }
    function number() {
        [...people.children].forEach((box, i) => {
            box.querySelector('.person__title span').textContent = t(`${i + 1}人目`, `Person ${i + 1}`);
            box.querySelector('.person__del').hidden = people.children.length === 1;
        });
    }

    // 3点セットと単品の重なりを止めて、合計（日数分）を出す
    function refresh() {
        refreshStock();
        let total = 0;
        [...people.children].forEach((box) => {
            const at = (v) => box.querySelector(`.person__items input[value="${v}"]`);
            at('set').disabled = !!setClosed();
            if (setClosed()) at('set').checked = false;
            ['mask', 'fin', 'jacket'].forEach((v) => {
                at(v).disabled = at('set').checked;
                if (at('set').checked) at(v).checked = false;
            });
            ITEMS.forEach((i) => { if (at(i.id).checked) total += i.price; });
        });
        extraInputs.forEach((i) => { if (/^\d+$/.test(i.value)) total += EXTRAS[i.dataset.extra] * Math.min(Number(i.value), 20); });
        const days = picked().length || 1;
        show($('total-days'), days > 1 && total ? t(`1日 ${money(total)} × ${days}日分`, `${money(total)} per day × ${days} days`) : '');
        total *= days;
        $('total').textContent = money(total);
        return total;
    }
    extraInputs.forEach((i) => i.addEventListener('input', () => { show($('extra-err'), extraError()); refresh(); }));
    $('add-person').addEventListener('click', addPerson);
    addPerson();

    function collect() {
        const dates = picked();
        return {
            date: $('date').value ? dates[0] : '', dates, time: $('time').value,
            name: $('name').value.trim(), email: $('email').value.trim(), tel: $('tel').value.trim(),
            people: [...people.children].map((box) => {
                const p = {};
                box.querySelectorAll('[data-k]').forEach((i) => { p[i.dataset.k] = i.value.trim(); });
                p.items = [...box.querySelectorAll('.person__items input:checked')].map((c) => c.value);
                return p;
            }),
            extras: extraInputs.filter((i) => Number(i.value) > 0).map((i) => ({ id: i.dataset.extra, count: Number(i.value) })),
            note: $('note').value.trim(),
            website: $('website').value,
            ...(EN ? { lang: 'en' } : {}), // 英語で申し込んだ人には、英語でメールを送る
        };
    }

    function check(d) {
        if (!d.date) return t('ご利用日を選んでください。', 'Please choose a date.');
        if (d.date < $('date').min) return t('ご利用日は今日以降を選んでください。', 'Please choose today or a later date.');
        if (dateProblem()) return dateProblem();
        if (!d.time) return t('受け取りの時間を選んでください。', 'Please choose a pick-up time.');
        const field = Object.keys(rules).map(checkField).find(Boolean);
        if (field) return field;
        const tent = d.extras.some((x) => x.id === 'tent');
        for (const [i, p] of d.people.entries()) {
            if (tent && !p.items.length && !p.height && !p.weight && !p.foot) continue; // テントだけの申し込み
            const who = t(`${i + 1}人目の`, `Person ${i + 1}: `);
            if (!p.items.length) return t(`${who}借りるものを選んでください。`, `${who}please choose what to rent.`);
            const bad = Object.keys(SIZES).map((k) => sizeError(k, p[k])).find(Boolean);
            if (bad) return who + bad;
            const jacket = p.items.some((x) => x === 'set' || x === 'jacket');
            const fins = p.items.some((x) => x === 'set' || x === 'fin' || x === 'boots');
            if (jacket && (!p.height || !p.weight)) return t(`${who}身長と体重を入力してください。`, `${who}please enter height and weight.`);
            if (fins && !p.foot) return t(`${who}足のサイズを入力してください。`, `${who}please enter foot size.`);
        }
        return extraError();
    }

    const confirmBox = $('confirm'), confirmError = $('confirm-error');
    let pending = null; // 確認画面に出している内容

    function finish() {
        form.hidden = true;
        confirmBox.hidden = true;
        $('done').hidden = false;
        $('done').focus();
    }
    if (location.search.includes('paid=1')) { // Squareの支払いから戻ったとき
        $('done-title').textContent = t('お支払いの画面から戻りました', 'You are back from the payment page');
        $('done-text').textContent = t('お支払いが確認でき次第、予約確定のメールをお送りします。', 'We will email your booking confirmation once the payment is confirmed.');
        finish();
    }

    // 確認画面に出す文
    function summary(d) {
        const fmt = (v) => { const day = new Date(`${v}T00:00:00`); return EN ? `${DAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${day.getDate()}, ${day.getFullYear()}` : `${day.getFullYear()}年${day.getMonth() + 1}月${day.getDate()}日（${'日月火水木金土'[day.getDay()]}）`; };
        const count = d.dates.length;
        // 日にちが続くところをまとめる。続けて借りる間は返却せず、最後の日に返却する
        const runs = d.dates.reduce((list, v) => {
            const run = list[list.length - 1];
            if (run && Date.parse(v) - Date.parse(run[run.length - 1]) === 24 * 3600000) run.push(v);
            else list.push([v]);
            return list;
        }, []);
        const plan = runs.map((r) => t(`受け取り: ${fmt(r[0])}${d.time}\n返却: ${r.length > 1 ? `${fmt(r[r.length - 1])}の` : '当日の'}営業時間中`, `Pick up: ${fmt(r[0])} at ${d.time}\nReturn: ${r.length > 1 ? fmt(r[r.length - 1]) : 'the same day'}, during opening hours`)).join('\n');
        const people = d.people.map((p, i) => {
            const items = p.items.map((id) => { const x = ITEMS.find((y) => y.id === id); return EN ? x.en : x.label.split(' ')[0]; }).join(t('・', ', '));
            const sizes = [p.height && t(`身長${p.height}cm`, `height ${p.height} cm`), p.weight && t(`体重${p.weight}kg`, `weight ${p.weight} kg`), p.foot && t(`足${p.foot}cm`, `foot ${p.foot} cm`)].filter(Boolean).join(t('・', ', '));
            return t(`${i + 1}人目: ${items}${sizes ? `（${sizes}）` : ''}`, `Person ${i + 1}: ${items}${sizes ? ` (${sizes})` : ''}`);
        });
        const extras = extraInputs.filter((i) => Number(i.value) > 0).map((i) => `${i.parentElement.textContent.trim()} ×${Number(i.value)}`);
        return [
            count > 1 ? `${t(`ご利用日（${count}日間）`, `Dates (${count} days)`)}: ${d.dates.map(fmt).join(t('・', '; '))}\n${plan}` : t(`ご利用日: ${fmt(d.date)}${d.time}`, `Date: ${fmt(d.date)} at ${d.time}`),
            `${t('お名前', 'Name')}: ${d.name}`, `${t('メール', 'Email')}: ${d.email}`, `${t('電話', 'Phone')}: ${d.tel}`,
            ...people,
            ...(extras.length ? [`${t('そのほか', 'Other items')}: ${extras.join(t('、', ', '))}`] : []),
            ...(d.note ? [`${t('ご質問・ご要望', 'Questions or requests')}: ${d.note}`] : []),
            `${t(`料金（税込・${count > 1 ? `${count}日分` : '1日'}）`, `Total (tax included, ${count > 1 ? `${count} days` : '1 day'})`)}: ${$('total').textContent}`,
        ].join('\n');
    }

    // 申し込む → 確認画面 → 確定する、の順
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = collect();
        const msg = check(d);
        show(error, msg);
        if (msg) return;
        d.people = d.people.filter((p) => p.items.length);
        pending = d;
        refresh();
        $('confirm-detail').textContent = summary(d);
        // 今日の予約と、前日9時を過ぎた翌日の予約は、キャンセルできないことを出す
        const late = Date.now() >= Date.parse(`${d.date}T09:00:00+09:00`) - 24 * 3600000;
        $('confirm-today').textContent = d.date === jstToday()
            ? t('ご利用日が今日のご予約は、キャンセルができませんのでご注意ください。', 'Please note: a booking for today cannot be cancelled.')
            : t('ご利用日の前日9時を過ぎているため、このご予約はキャンセルができませんのでご注意ください。', 'Please note: it is past 9:00 a.m. (Japan time) on the day before, so this booking cannot be cancelled.');
        $('confirm-today').hidden = !late;
        show(confirmError, '');
        form.hidden = true;
        confirmBox.hidden = false;
        confirmBox.focus();
        confirmBox.scrollIntoView();
    });
    $('back').addEventListener('click', () => {
        confirmBox.hidden = true;
        form.hidden = false;
        form.scrollIntoView();
    });
    $('fix').addEventListener('click', async () => {
        const d = pending;
        if (window.solPreview) { finish(); window.solPreview(d, refresh(), ITEMS); return; }
        const button = $('fix');
        button.disabled = true;
        try {
            if (!ENDPOINT) throw new Error('not ready');
            // text/plain で送ると、ブラウザの事前確認（CORS）なしで Apps Script に届く
            const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(d) });
            const out = await res.json();
            if (out.error === 'full' || out.error === 'stock') await load();
            if (!out.ok) throw new Error(out.error || 'error');
            if (window.gtag) gtag('event', 'generate_lead', { form: 'rental_reserve' });
            finish();
        } catch (err) {
            show(confirmError, err.message === 'full' || err.message === 'stock' ? t('器材の空きがなくなりました。「戻って直す」を押して、内容を確かめてください。', 'Some gear is no longer available. Press "Back" and check your choices.') : err.message === 'sea' ? SEA : err.message === 'closed' ? OFF : err.message === 'time' ? t('受け取りの時間が、この日の貸し出し時間の外です。戻って選び直してください。', 'That pick-up time is outside our hours for this day. Please go back and choose again.') : t('送れませんでした。時間をおいてもう一度お試しいただくか、InstagramのDMでご連絡ください。', 'We could not send your request. Please try again later, or send us a DM on Instagram.'));
            button.disabled = false;
        }
    });
    window.solForm = { collect, finish };
})();
