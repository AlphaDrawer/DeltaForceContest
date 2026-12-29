/* ==========================================================================
   Delta Force Society, HKU — New Year 2027 Event Page Controller
   ========================================================================== */
(function () {
  'use strict';

  var EVENT_SLUG = 'newyear-2027';
  var site = window.DFS_SITE;
  var toastEl = document.getElementById('toast');
  var toastTimer = 0;

  var evData = {
    startTime: '2026-12-29T12:00:00+08:00',
    endTime: '2027-01-02T20:00:00+08:00',
    updatedAt: '',
    scoreSubmitUrl: '',
    tracks: { hazard: { entries: [] }, warfare: { entries: [] } }
  };

  var authDetail = null;
  var myReg = null;
  var adminWechat = 'ThesniperX';

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  function translateRegError(err) {
    var msg = (err && err.message) ? String(err.message) : '操作失败，请稍后重试';
    if (/game_uid/i.test(msg)) return '请先在账号中心绑定并锁定游戏数字 UID 后再报名';
    if (/not open|has ended|not started/i.test(msg)) return '当前活动报名通道未开放或已截止';
    return msg;
  }

  function updateCountdown() {
    var cd = site.computeCountdownState(evData.startTime, evData.endTime);
    document.getElementById('nyCdLabel').textContent = cd.label;
    document.getElementById('nyCdTimer').textContent = cd.phase === 'ended' ? 'ENDED // 01.02' : cd.timerText;
  }

  function loadRegCount() {
    if (!window.DFS_AUTH) return;
    window.DFS_AUTH.getEventStats(EVENT_SLUG).then(function (st) {
      document.getElementById('nyRegCount').textContent = String(st.registered_count) + ' 人';
    }).catch(function () {
      document.getElementById('nyRegCount').textContent = '0 人';
    });
  }

  function renderTrack(elId, entries, unit) {
    var el = document.getElementById(elId);
    if (!entries || !entries.length) return;
    el.innerHTML = entries.map(function (e, i) {
      var valStr = unit === 'loot'
        ? Number(e.value).toLocaleString('en-US') + ' (Δ' + Number(e.diff).toLocaleString('en-US') + ')'
        : Number(e.value).toFixed(2) + ' (Δ' + Number(e.diff).toFixed(2) + ')';
      return (
        '<div class="ny-board-row">' +
          '<span class="ny-board-rank">0' + (i + 1) + '</span>' +
          '<div><div style="font-weight:800;">' + site.escapeHtml(e.game_id || '--') + '</div><div style="font-size:11px;color:rgba(215,208,202,0.62);">' + site.escapeHtml(e.time || '--') + '</div></div>' +
          '<span class="ny-board-val">' + site.escapeHtml(valStr) + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function loadEventData() {
    fetch('../../data/newyear-2027.json?v=20261229e', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        evData = Object.assign({}, evData, data);
        if (site.isSafeExternalUrl(evData.scoreSubmitUrl)) {
          var a = document.getElementById('btnScoreSubmit');
          a.href = evData.scoreSubmitUrl.trim();
          a.rel = 'noopener noreferrer';
          a.classList.remove('is-hidden');
          document.getElementById('btnScorePending').classList.add('is-hidden');
        }
        if (evData.updatedAt) {
          document.getElementById('boardUpdatedNote').textContent = '最近核验更新：' + evData.updatedAt + '，仅展示游戏昵称、成绩与对局时间。';
        }
        renderTrack('boardHazard', evData.tracks && evData.tracks.hazard && evData.tracks.hazard.entries, 'loot');
        renderTrack('boardWarfare', evData.tracks && evData.tracks.warfare && evData.tracks.warfare.entries, 'kd');
        updateCountdown();
      })
      .catch(function () {});
  }

  function renderActionState() {
    var callout = document.getElementById('regStatusCallout');
    var btnReg = document.getElementById('btnRegister');
    var btnCancel = document.getElementById('btnCancelReg');
    var btnLogin = document.getElementById('btnGoLogin');
    var btnCopyWx = document.getElementById('btnCopyWechat');

    btnCancel.classList.add('is-hidden');
    btnLogin.classList.add('is-hidden');
    btnCopyWx.classList.add('is-hidden');
    callout.classList.remove('is-ok', 'is-warn');

    if (!authDetail || !authDetail.ready) {
      btnReg.disabled = true;
      callout.textContent = '正在检查登录状态…';
      return;
    }

    if (!authDetail.user) {
      btnReg.disabled = true;
      btnReg.textContent = '一键报名（需先登录）';
      btnLogin.classList.remove('is-hidden');
      callout.textContent = '请先登录社团账号并绑定游戏数字 UID，然后返回本页一键报名。';
      return;
    }

    var profile = authDetail.profile || {};
    var isStrong = profile.verify_level === 'strong_verified';
    var hasUid = Boolean(profile.game_uid && profile.uid_locked);
    var isReg = Boolean(myReg && myReg.status === 'registered');

    if (!isStrong) {
      btnCopyWx.classList.remove('is-hidden');
      btnCopyWx.textContent = '复制管理员微信：' + adminWechat;
    }

    if (isReg) {
      btnReg.disabled = true;
      btnReg.textContent = '已完成报名 ✓';
      btnCancel.classList.remove('is-hidden');
      if (isStrong) {
        callout.classList.add('is-ok');
        callout.textContent = '你已完成报名且具备强认证资格，直接前往右侧提交成绩即可参与排名与抽奖。';
      } else {
        callout.classList.add('is-warn');
        callout.innerHTML = '已完成报名。<strong>领奖提示：</strong>可在 <strong>01-02 20:00</strong> 截止前加管理员微信 <strong>' + site.escapeHtml(adminWechat) + '</strong> 完成一次学生证核验，升级为强认证即可领奖。';
      }
      return;
    }

    if (!hasUid) {
      btnReg.disabled = true;
      btnReg.textContent = '请先绑定游戏 UID';
      btnLogin.textContent = '前往绑定游戏 UID →';
      btnLogin.href = '../../account/';
      btnLogin.classList.remove('is-hidden');
      callout.classList.add('is-warn');
      callout.innerHTML = '你已登录（' + site.escapeHtml(window.DFS_AUTH.formatMemberNo(profile)) + '），报名前请先在账号中心绑定游戏数字 UID。';
      return;
    }

    btnReg.disabled = false;
    btnReg.textContent = '一键报名';
    if (isStrong) {
      callout.classList.add('is-ok');
      callout.innerHTML = '已就绪：<strong>' + site.escapeHtml(window.DFS_AUTH.formatMemberNo(profile)) + '</strong> · 强认证 ✓ · 游戏昵称 <strong>' + site.escapeHtml(profile.game_id || '--') + '</strong>';
    } else {
      callout.classList.add('is-warn');
      callout.innerHTML = '已就绪可先报名打局交图（<strong>' + site.escapeHtml(window.DFS_AUTH.formatMemberNo(profile)) + '</strong>）；在 <strong>01-02 20:00</strong> 截止前加管理员微信 <strong>' + site.escapeHtml(adminWechat) + '</strong> 完成一次学生证核验升级为强认证即可领奖。';
    }
  }

  function refreshMyReg() {
    if (!authDetail || !authDetail.user || !window.DFS_AUTH) {
      myReg = null;
      renderActionState();
      return;
    }
    window.DFS_AUTH.getMyRegistration(EVENT_SLUG).then(function (r) {
      myReg = r;
      renderActionState();
    }).catch(function () {
      renderActionState();
    });
  }

  function boot() {
    loadEventData();
    updateCountdown();
    setInterval(updateCountdown, 1000);

    if (window.DFS_AUTH) {
      window.DFS_AUTH.getSiteConfig().then(function (cfg) {
        if (cfg && cfg.adminWechat) adminWechat = cfg.adminWechat;
        renderActionState();
      });
      loadRegCount();
      window.DFS_AUTH.onAuthChange(function (detail) {
        authDetail = detail;
        refreshMyReg();
      });
    }

    document.getElementById('btnRegister').addEventListener('click', function () {
      var btn = document.getElementById('btnRegister');
      btn.disabled = true;
      btn.textContent = '报名中…';
      window.DFS_AUTH.registerEvent(EVENT_SLUG).then(function (r) {
        myReg = r;
        showToast('报名成功！');
        loadRegCount();
        renderActionState();
      }).catch(function (err) {
        showToast('报名失败：' + translateRegError(err));
        renderActionState();
      });
    });

    document.getElementById('btnCancelReg').addEventListener('click', function () {
      var btn = document.getElementById('btnCancelReg');
      btn.disabled = true;
      window.DFS_AUTH.cancelRegistration(EVENT_SLUG).then(function (r) {
        myReg = r;
        showToast('已取消报名');
        loadRegCount();
        renderActionState();
      }).catch(function (err) {
        showToast('操作失败：' + translateRegError(err));
      }).then(function () {
        btn.disabled = false;
      });
    });

    document.getElementById('btnCopyWechat').addEventListener('click', function () {
      var btn = document.getElementById('btnCopyWechat');
      function done() {
        btn.classList.add('is-copied');
        btn.textContent = '已复制：' + adminWechat;
        showToast('已复制管理员微信号：' + adminWechat);
        window.setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.textContent = '复制管理员微信：' + adminWechat;
        }, 1800);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(adminWechat).then(done).catch(fallback);
      } else {
        fallback();
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = adminWechat;
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
        done();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
