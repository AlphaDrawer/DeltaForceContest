/* ==========================================================================
   Delta Force Society, HKU — Newcomer Guide Page Controller
   ========================================================================== */
(function () {
  'use strict';

  function boot() {
    var tabs = document.querySelectorAll('[data-nfc-tab]');
    var panes = document.querySelectorAll('[data-nfc-pane]');

    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-nfc-tab');
        tabs.forEach(function (t) {
          var active = t === btn;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panes.forEach(function (p) {
          p.classList.toggle('is-active', p.getAttribute('data-nfc-pane') === target);
        });
      });
    });

    var toastTimer = null;
    function showToast(msg) {
      var el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        el.classList.remove('show');
      }, 2200);
    }

    var copyBtn = document.getElementById('copyPkgBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = document.getElementById('pkgName').textContent.trim();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            showToast('已复制包名：' + text);
          }).catch(function () {
            prompt('请手动复制包名：', text);
          });
        } else {
          prompt('请手动复制包名：', text);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
