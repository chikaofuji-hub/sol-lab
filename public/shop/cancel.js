// ご予約のメールのリンクから開くキャンセルのページ
(() => {
    const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzM2etFzy5E9wbYz4CeBnVTDRSQjyuhvaFp_WkBsNyyic0J7AkxHrgmVmjt-btrtyKs/exec';
    const $ = (id) => document.getElementById(id);
    const q = new URLSearchParams(location.search);
    const id = q.get('id'), c = q.get('c');
    const ERROR = 'うまくいきませんでした。時間をおいて開き直すか、ご予約のメールへの返信でご連絡ください。';
    const say = (text) => { $('status').textContent = text; };
    // text/plain で送ると、ブラウザの事前確認（CORS）なしで Apps Script に届く。Googleのログイン情報は送らない
    const call = async (action) => {
        const res = await fetch(ENDPOINT, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action, id, c }) });
        return res.json();
    };
    const show = (v) => {
        $('detail').textContent = `ご利用日: ${v.date} ${v.time}\nお名前: ${v.name}様\n料金: ${v.total}`;
        $('detail').hidden = false;
        $('guide').hidden = !v.can;
        $('cancel').hidden = !v.can;
    };
    const closed = (v) => (v.late
        ? 'キャンセルのご依頼は、ご利用日の前日9時までです。当日のキャンセルはできません。船や飛行機の欠航で新島へ来られない場合は返金しますので、ご予約のメールへの返信でご連絡ください。'
        : `このご予約は「${v.status}」のため、キャンセルの手続きはありません。`);

    if (!id || !c) { say('このページは、ご予約のメールのリンクから開いてください。'); return; }
    call('view').then((o) => {
        if (!o.ok) { say(o.error === 'notfound' ? 'このご予約は見つかりません。' : ERROR); return; }
        show(o.view);
        say(o.view.can ? '' : closed(o.view));
    }).catch(() => say(ERROR));

    $('cancel').addEventListener('click', async () => {
        if (!window.confirm('予約をキャンセルします。よろしいですか？')) return;
        $('cancel').disabled = true;
        say('キャンセルしています…');
        try {
            const o = await call('cancel');
            if (!o.ok) throw new Error(o.error);
            show(o.view);
            say(o.message);
        } catch (err) {
            say(ERROR);
        }
        $('cancel').disabled = false;
    });
})();
