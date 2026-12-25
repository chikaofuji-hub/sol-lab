// 「水温の目安」のグラフ。数字は water.json（scripts/update_umi.py が気象庁のデータから作ります）。
(() => {
    const boxes = document.querySelectorAll('[data-water]');
    if (!boxes.length) return;
    const draw = (w) => boxes.forEach((box) => {
        const cols = w.months.map((t) => `<div class="water__col${t >= 25 ? ' water__col--hot' : ''}"><span>${Math.round(t)}</span><div class="water__bar" style="height:${Math.round((t / 30) * 160)}px"></div></div>`).join('');
        const names = w.months.map((_, i) => `<span>${i + 1}月</span>`).join('');
        box.innerHTML = `<p class="water__title">${w.year}年の月ごとの水温（℃）</p>
            <div class="water__bars" role="img" aria-label="${w.months.map((t, i) => `${i + 1}月 ${t}度`).join('、')}">${cols}</div>
            <div class="water__months" aria-hidden="true">${names}</div>
            <p class="water__note">気象庁の海面水温（伊豆諸島北部沿岸）の月平均です。浜で測った値ではないので、おおよその目安にしてください。赤は25℃以上の月です。</p>`;
    });
    if (window.solWater) draw(window.solWater);
    else fetch('water.json').then((r) => r.json()).then(draw).catch(() => {});
})();
