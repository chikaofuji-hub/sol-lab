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
$(window).scroll(function () {
var scrollAnimationElm = document.querySelectorAll('.scroll_up');
var scrollAnimationFunc = function () {
  for (var i = 0; i < scrollAnimationElm.length; i++) {
    var triggerMargin = 100;
    if (window.innerHeight > scrollAnimationElm[i].getBoundingClientRect().top + triggerMargin) {
      scrollAnimationElm[i].classList.add('on');
    }
  }
}
window.addEventListener('load', scrollAnimationFunc);
window.addEventListener('scroll', scrollAnimationFunc);
});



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

