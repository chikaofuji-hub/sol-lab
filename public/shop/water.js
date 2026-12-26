// 「水温の目安」のグラフ。数字は water.json（scripts/update_umi.py が気象庁のデータから作ります）。
(() => {
    const boxes = document.querySelectorAll('[data-water]');
    if (!boxes.length) return;
    const en = document.documentElement.lang === 'en';
    const dataUrl = new URL('water.json', document.currentScript.src);
    const month = (i) => en ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i] : `${i + 1}月`;
    const draw = (w) => boxes.forEach((box) => {
        const cols = w.months.map((t) => `<div class="water__col${t >= 25 ? ' water__col--hot' : ''}"><span>${Math.round(t)}</span><div class="water__bar" style="height:${Math.round((t / 30) * 160)}px"></div></div>`).join('');
        const names = w.months.map((_, i) => `<span>${month(i)}</span>`).join('');
        const title = en ? `Monthly water temperature, ${w.year} (°C)` : `${w.year}年の月ごとの水温（℃）`;
        const aria = w.months.map((t, i) => en ? `${month(i)} ${t}°C` : `${i + 1}月 ${t}度`).join(en ? ', ' : '、');
        const note = en
            ? 'Monthly average sea surface temperature from the Japan Meteorological Agency (northern Izu Islands coast). Not measured at the beach, so treat it as a rough guide. Red bars are months at 25°C or higher.'
            : '気象庁の海面水温（伊豆諸島北部沿岸）の月平均です。浜で測った値ではないので、おおよその目安にしてください。赤は25℃以上の月です。';
        box.innerHTML = `<p class="water__title">${title}</p>
            <div class="water__bars" role="img" aria-label="${aria}">${cols}</div>
            <div class="water__months" aria-hidden="true">${names}</div>
            <p class="water__note">${note}</p>`;
    });
    if (window.solWater) draw(window.solWater);
    else fetch(dataUrl).then((r) => r.json()).then(draw).catch(() => {});
})();
