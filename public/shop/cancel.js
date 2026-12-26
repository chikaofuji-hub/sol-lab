// ご予約のメールのリンクから開くキャンセルのページ
(() => {
    const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzM2etFzy5E9wbYz4CeBnVTDRSQjyuhvaFp_WkBsNyyic0J7AkxHrgmVmjt-btrtyKs/exec';
    const $ = (id) => document.getElementById(id);
    const q = new URLSearchParams(location.search);
    const id = q.get('id'), c = q.get('c');
    const EN = document.documentElement.lang === 'en'; // 英語のページ（shop/en/cancel.html）
    const t = (ja, en) => (EN ? en : ja);
    const STATUS = { 受付: 'received', 支払い待ち: 'waiting for payment', 確定: 'confirmed', キャンセル: 'cancelled', お断り: 'declined', 期限切れ: 'expired', 中止: 'called off' };
    const ERROR = t('うまくいきませんでした。時間をおいて開き直すか、ご予約のメールへの返信でご連絡ください。', 'Something went wrong. Please open the page again later, or reply to your booking email.');
    const say = (text) => { $('status').textContent = text; };
    // text/plain で送ると、ブラウザの事前確認（CORS）なしで Apps Script に届く。Googleのログイン情報は送らない
    const call = async (action) => {
        const res = await fetch(ENDPOINT, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action, id, c }) });
        return res.json();
    };
    const show = (v) => {
        $('detail').textContent = t(`ご利用日: ${v.date} ${v.time}\nお名前: ${v.name}様\n料金: ${v.total}`, `Date: ${v.date} at ${v.time}\nName: ${v.name}\nPrice: ${v.total}`);
        $('detail').hidden = false;
        $('guide').hidden = !v.can;
        $('cancel').hidden = !v.can;
    };
    const closed = (v) => (v.late
        ? t('キャンセルのご依頼は、ご利用日の前日9時までです。当日のキャンセルはできません。船や飛行機の欠航で新島へ来られない場合は返金しますので、ご予約のメールへの返信でご連絡ください。', 'Cancellations are accepted until 9:00 a.m. (Japan time) on the day before your rental. Same-day cancellation is not possible. If a cancelled ferry or flight stops you from reaching Niijima, we will refund you: please reply to your booking email.')
        : t(`このご予約は「${v.status}」のため、キャンセルの手続きはありません。`, `This booking is ${STATUS[v.status] || 'closed'}, so there is nothing to cancel.`));

    if (!id || !c) { say(t('このページは、ご予約のメールのリンクから開いてください。', 'Please open this page from the link in your booking email.')); return; }
    call('view').then((o) => {
        if (!o.ok) { say(o.error === 'notfound' ? t('このご予約は見つかりません。', 'We could not find this booking.') : ERROR); return; }
        show(o.view);
        say(o.view.can ? '' : closed(o.view));
    }).catch(() => say(ERROR));

    $('cancel').addEventListener('click', async () => {
        if (!window.confirm(t('予約をキャンセルします。よろしいですか？', 'Cancel this booking?'))) return;
        $('cancel').disabled = true;
        say(t('キャンセルしています…', 'Cancelling…'));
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
