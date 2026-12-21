// GA4：お問い合わせボタンのクリックを計測（どのボタンから来たかを cta_position で記録）
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('a[data-cta]') : null;
  if (!a || typeof gtag !== 'function') return;
  gtag('event', 'contact_cta_click', { cta_position: a.getAttribute('data-cta') });
});
