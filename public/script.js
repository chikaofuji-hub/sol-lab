// ハンバーガーメニュー
$(function(){
  $('.menuButton').on("click",function(){
      $(this).toggleClass('active');
      $('#nav').toggleClass('active');
      $('#mask').toggleClass('active')
  });
});

// // 以下１行を追加
// $(document).on('turbolinks:load', function() {
//   $(function(){
//     $('.menuButton').on("click",function(){
//         $(this).toggleClass('active');
//         $('#nav').toggleClass('active');
//         $('#mask').toggleClass('active')
//     });
//   });
// // 閉じタグも忘れず追加
// });




//scroll_effect
// 画面に入った .scroll_up にクラス on を付けてふわっと表示する。
// 最初の表示（スクロールなし）でも、見えている部分はすぐに出す。
(function () {
  var triggerMargin = 100;
  var scrollAnimationFunc = function () {
    var scrollAnimationElm = document.querySelectorAll('.scroll_up:not(.on)');
    for (var i = 0; i < scrollAnimationElm.length; i++) {
      if (window.innerHeight > scrollAnimationElm[i].getBoundingClientRect().top + triggerMargin) {
        scrollAnimationElm[i].classList.add('on');
      }
    }
  };
  window.addEventListener('scroll', scrollAnimationFunc, { passive: true });
  window.addEventListener('resize', scrollAnimationFunc);
  window.addEventListener('load', scrollAnimationFunc);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      requestAnimationFrame(scrollAnimationFunc);
    });
  } else {
    requestAnimationFrame(scrollAnimationFunc);
  }
})();



// $(function () {
// var webStorage = function () {
//   if (sessionStorage.getItem('access')) {
//     /*
//       2回目以降アクセス時の処理
//     */
//     $(".start").addClass('is-active');
//   } else {
//     /*
//       初回アクセス時の処理
//     */
//     sessionStorage.setItem('access', 'true'); // sessionStorageにデータを保存
//     $(".KVload_pc").addClass('is-active');
//     $(".KVload_pcimg").addClass('is-active');  // loadingアニメーションを表示
//     setTimeout(function () {
//       // ローディングを数秒後に非表示にする
//       $(".KVload_pc").addClass('is-active');
//       $(".KVload_pcimg").addClass('is-active');
//       $(".KVload_pc").removeClass('is-active');
//       $(".KVload_pcimg").removeClass('is-active');
//       $(".start").addClass('is-active');
//     }, 8000); // ローディングを表示する時間
//   }
// }
// webStorage();
// });

