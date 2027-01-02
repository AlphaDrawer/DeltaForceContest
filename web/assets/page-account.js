/* ==========================================================================
   Delta Force Society, HKU — Account & Verification Page Controller
   ========================================================================== */
(function () {
  'use strict';

  var site = window.DFS_SITE;
  var toastEl = document.getElementById('toast');
  var toastTimer = 0;
  var resendTimer = 0;
  var resendLeft = 0;
  var currentEmail = '';
  var siteCfg = { onboardingFormUrl: '', adminWechat: 'ThesniperX', adminQq: '3278724958' };

  var ALLOWED_NEXT_ROUTES = {
    'admin/': '../admin/',
    'events/': '../events/',
    'events/newyear-2027/': '../events/newyear-2027/',
    'events/apex-s12/': '../events/apex-s12/',
    'guide/': '../guide/'
  };

  var EVENT_LABELS = {
    'newyear-2027': { title: '过三爆四，劲过新春', href: '../events/newyear-2027/' },
    'apex-s12': { title: 'S12 纵横巅峰赛', href: '../events/apex-s12/' }
  };

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  function setMsg(el, text, kind) {
    if (!el) return;
    if (!text) {
      el.className = 'ui-msg';
      el.textContent = '';
      return;
    }
    el.textContent = text;
    el.className = 'ui-msg is-show ' + (kind === 'ok' ? 'is-ok' : 'is-err');
  }

  function getSafeNext() {
    var params = new URLSearchParams(window.location.search);
    var raw = (params.get('next') || '').trim().replace(/^\.?\//, '');
    if (!raw) return '';
    var normalized = raw.endsWith('/') ? raw : (raw + '/');
    return ALLOWED_NEXT_ROUTES[normalized] || '';
  }

  function copyText(text, btn) {
    function done() {
      showToast('已复制：' + text);
      if (btn) {
        var old = btn.textContent;
        btn.textContent = '已复制';
        btn.classList.add('is-copied');
        window.setTimeout(function () {
          btn.textContent = old;
          btn.classList.remove('is-copied');
        }, 1600);
      }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      done();
    }
  }

  function startResendCooldown(sec) {
    var btn = document.getElementById('btnResendOtp');
    clearInterval(resendTimer);
    resendLeft = sec;
    btn.disabled = true;
    btn.textContent = '重新发送 (' + resendLeft + 's)';
    resendTimer = window.setInterval(function () {
      resendLeft -= 1;
      if (resendLeft <= 0) {
        clearInterval(resendTimer);
        btn.disabled = false;
        btn.textContent = '重新发送';
      } else {
        btn.textContent = '重新发送 (' + resendLeft + 's)';
      }
    }, 1000);
  }

  function updateStepper(profile) {
    var stepUid = document.getElementById('stepUid');
    var stepUidIdx = document.getElementById('stepUidIdx');
    var stepUidState = document.getElementById('stepUidState');
    var stepVerify = document.getElementById('stepVerify');
    var stepVerifyIdx = document.getElementById('stepVerifyIdx');
    var stepVerifyTitle = document.getElementById('stepVerifyTitle');
    var stepVerifyState = document.getElementById('stepVerifyState');

    var hasUid = Boolean(profile.game_uid && profile.uid_locked);
    var isStrong = profile.verify_level === 'strong_verified';
    var isExternal = profile.account_type === 'external';

    stepUid.classList.toggle('is-done', hasUid);
    stepUid.classList.toggle('is-current', !hasUid);
    stepUidIdx.textContent = hasUid ? '✓' : '2';
    stepUidState.textContent = hasUid ? '已绑定并锁定' : '点击去填写';

    if (isExternal) {
      stepVerify.classList.add('is-done');
      stepVerify.classList.remove('is-current');
      stepVerifyIdx.textContent = '✓';
      stepVerifyTitle.textContent = '校外队友身份';
      stepVerifyState.textContent = '可参加开放赛事';
    } else {
      stepVerifyTitle.textContent = '港大身份核验';
      stepVerify.classList.toggle('is-done', isStrong);
      stepVerify.classList.toggle('is-current', hasUid && !isStrong);
      stepVerifyIdx.textContent = isStrong ? '✓' : '3';
      stepVerifyState.textContent = isStrong ? '已通过强认证' : '领奖前完成一次即可';
    }
  }

  function renderVerifyGuide(profile) {
    var auth = window.DFS_AUTH;
    var card = document.getElementById('verifyGuideCard');
    var title = document.getElementById('verifyGuideTitle');
    var badge = document.getElementById('verifyGuideBadge');
    var body = document.getElementById('verifyGuideBody');
    var bInfo = auth.getVerifyBadge(profile);

    badge.className = 'verify-badge ' + bInfo.cls;
    badge.textContent = bInfo.label;

    if (profile.verify_level === 'strong_verified') {
      card.classList.add('is-strong');
      title.textContent = '已完成强认证';
      body.innerHTML =
        '<p class="ui-card-desc">你的港大在读身份已核验通过，后续参与官方支持的有奖活动直接报名即可。如需修改已锁定的游戏 UID，请联系管理员微信 <strong>' +
        site.escapeHtml(siteCfg.adminWechat) + '</strong>。</p>';
      return;
    }

    card.classList.remove('is-strong');
    title.textContent = profile.account_type === 'external' ? '校外队友说明' : '港大身份核验';

    var safeFormUrl = site.isSafeExternalUrl(siteCfg.onboardingFormUrl) ? siteCfg.onboardingFormUrl.trim() : '';
    var formHtml = safeFormUrl
      ? '<a class="ui-btn ui-btn-primary" href="' + site.escapeHtml(safeFormUrl) + '" target="_blank" rel="noopener noreferrer">填写一次性建档表 →</a>'
      : '<button class="ui-btn ui-btn-ghost" type="button" disabled>建档表链接待发布</button>';

    if (profile.account_type === 'external') {
      body.innerHTML =
        '<p class="ui-card-desc" style="margin-bottom:10px;">你当前使用<strong>校外队友</strong>身份（编号 <code class="ui-code">EXT-xxx</code>），可以参加社团日常组队和面向外校固排开放的赛事。</p>' +
        '<p class="ui-card-desc" style="margin-bottom:12px;">如果你是香港大学在读同学，退出后改用 <strong>@connect.hku.hk</strong> 或 <strong>@hku.hk</strong> 校邮登录，即可获得校内创始编号。</p>' +
        '<div class="contact-inline">' +
          '<span>管理员微信：<strong>' + site.escapeHtml(siteCfg.adminWechat) + '</strong></span>' +
          '<button type="button" class="ui-copy-chip" data-copy="' + site.escapeHtml(siteCfg.adminWechat) + '">复制</button>' +
        '</div>';
    } else {
      body.innerHTML =
        '<p class="ui-card-desc">参加需要核验港大在读身份的有奖活动前，完成下面两步即可，通过后账号会点亮「强认证」标记并长期有效：</p>' +
        '<ol class="step-mini">' +
          '<li><span class="step-mini-idx">1</span><span>填写一次建档表，供官方活动结案核验使用。</span></li>' +
          '<li><span class="step-mini-idx">2</span><span>添加管理员微信，备注 <strong>「强认证 + 你的社团编号」</strong> 并出示 HKU 学生证，人工核对后即可通过。</span></li>' +
        '</ol>' +
        '<div class="ui-actions" style="margin-bottom:12px;">' + formHtml + '</div>' +
        '<div class="contact-inline">' +
          '<span>管理员微信：<strong>' + site.escapeHtml(siteCfg.adminWechat) + '</strong></span>' +
          '<button type="button" class="ui-copy-chip" data-copy="' + site.escapeHtml(siteCfg.adminWechat) + '">复制微信</button>' +
        '</div>';
    }

    body.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyText(btn.getAttribute('data-copy'), btn);
      });
    });
  }

  function renderMyRegs() {
    var box = document.getElementById('myRegsList');
    window.DFS_AUTH.getAllMyRegistrations().then(function (rows) {
      if (!rows.length) {
        box.innerHTML = '<p class="ui-card-desc">你还没有报名任何活动，可以前往活动中心查看当前开放的活动。</p>';
        return;
      }
      box.innerHTML = rows.map(function (r) {
        var meta = EVENT_LABELS[r.event_slug] || { title: r.event_slug, href: '../events/' };
        var isReg = r.status === 'registered';
        var dt = r.created_at ? new Date(r.created_at).toLocaleString('zh-CN', { hour12: false }) : '--';
        return (
          '<div class="reg-item">' +
            '<div>' +
              '<div class="reg-title">' + site.escapeHtml(meta.title) + '</div>' +
              '<div class="reg-meta">' + (isReg ? '已报名' : '已取消') + ' · ' + site.escapeHtml(dt) + '</div>' +
            '</div>' +
            '<a class="ui-btn ui-btn-ghost ui-btn-sm" href="' + site.escapeHtml(meta.href) + '">查看活动 →</a>' +
          '</div>'
        );
      }).join('');
    }).catch(function () {
      box.innerHTML = '<p class="ui-card-desc">暂时无法读取报名记录，请稍后刷新。</p>';
    });
  }

  function renderDashboard(profile) {
    var auth = window.DFS_AUTH;
    var bInfo = auth.getVerifyBadge(profile);
    var passCard = document.getElementById('memberPassCard');
    passCard.classList.toggle('is-external', profile.account_type !== 'hku');

    document.getElementById('mpTag').textContent = profile.account_type === 'hku'
      ? 'HKU MEMBER // ACCESS KEY'
      : 'EXTERNAL SQUADMATE // ID';
    var mpBadge = document.getElementById('mpBadge');
    mpBadge.className = 'verify-badge ' + bInfo.cls;
    mpBadge.textContent = bInfo.label;

    document.getElementById('mpNo').textContent = auth.formatMemberNo(profile);
    document.getElementById('mpEmail').textContent = profile.email;
    document.getElementById('mpTypeLabel').textContent = '账号类型：' + (profile.account_type === 'hku' ? 'HKU 成员' : '校外队友');
    var methodMap = { hku_email_otp: '校邮验证码', manual_wechat_id: '人工核验学生证', none: '待核验' };
    document.getElementById('mpMethodLabel').textContent = '认证方式：' + (methodMap[profile.verify_method] || profile.verify_method);

    document.getElementById('btnGoAdmin').classList.toggle('is-hidden', !profile.is_admin);

    var idInput = document.getElementById('gameIdInput');
    var uidInput = document.getElementById('gameUidInput');
    var lockBadge = document.getElementById('uidLockBadge');
    var uidHint = document.getElementById('uidHint');

    idInput.value = profile.game_id || '';
    uidInput.value = profile.game_uid || '';
    if (profile.uid_locked) {
      uidInput.disabled = true;
      lockBadge.className = 'verify-badge is-strong';
      lockBadge.textContent = 'UID 已锁定';
      uidHint.textContent = '游戏 UID 已锁定；如需修改请联系管理员。';
    } else {
      uidInput.disabled = false;
      lockBadge.className = 'verify-badge is-unverified';
      lockBadge.textContent = '待绑定 UID';
      uidHint.textContent = '保存后会自动锁定，请仔细核对每一位数字。';
    }

    updateStepper(profile);
    renderVerifyGuide(profile);
    renderMyRegs();
  }

  function syncView(detail) {
    var loading = document.getElementById('loadingView');
    var login = document.getElementById('loginView');
    var dash = document.getElementById('dashboardView');

    if (!detail || !detail.ready) {
      loading.classList.remove('is-hidden');
      login.classList.add('is-hidden');
      dash.classList.add('is-hidden');
      return;
    }
    loading.classList.add('is-hidden');

    if (!detail.user || !detail.profile) {
      login.classList.remove('is-hidden');
      dash.classList.add('is-hidden');
      return;
    }
    login.classList.add('is-hidden');
    dash.classList.remove('is-hidden');
    renderDashboard(detail.profile);
  }

  function translateAuthError(err) {
    var msg = (err && err.message) ? String(err.message) : '操作失败，请稍后重试';
    if (/rate limit|too many/i.test(msg)) return '发送过于频繁，请稍后再试。';
    if (/token has expired|invalid|otp/i.test(msg)) return '验证码无效或已过期，请确认后重试或重新发送。';
    if (/duplicate key|unique/i.test(msg)) return '无法绑定该游戏 UID，请核对数字是否正确或联系管理员。';
    if (/locked/i.test(msg)) return '游戏 UID 已锁定，如需修改请联系管理员。';
    return msg;
  }

  function boot() {
    if (window.self !== window.top) {
      document.getElementById('loadingView').textContent = '请直接在独立浏览器标签页打开账号中心。';
      return;
    }

    var auth = window.DFS_AUTH;
    if (!auth) {
      document.getElementById('loadingView').textContent = '认证模块加载失败，请刷新页面重试。';
      return;
    }

    auth.getSiteConfig().then(function (cfg) {
      siteCfg = cfg;
      var st = auth.getState();
      if (st && st.profile) renderVerifyGuide(st.profile);
    });

    auth.onAuthChange(syncView);

    document.getElementById('stepLogin').addEventListener('click', function () {
      document.getElementById('memberPassCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    document.getElementById('stepUid').addEventListener('click', function () {
      var card = document.getElementById('gameBindCard');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var inp = document.getElementById('gameIdInput');
      if (inp) window.setTimeout(function () { inp.focus(); }, 250);
    });
    document.getElementById('stepVerify').addEventListener('click', function () {
      document.getElementById('verifyGuideCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    var btnSend = document.getElementById('btnSendOtp');
    var btnVerify = document.getElementById('btnVerifyOtp');
    var btnResend = document.getElementById('btnResendOtp');
    var btnChange = document.getElementById('btnChangeEmail');
    var emailInput = document.getElementById('emailInput');
    var otpInput = document.getElementById('otpInput');
    var authMsg = document.getElementById('authMsg');

    function handleSend() {
      var email = emailInput.value.trim().toLowerCase();
      if (!email) {
        setMsg(authMsg, '请输入邮箱地址', 'err');
        return;
      }
      btnSend.disabled = true;
      btnResend.disabled = true;
      setMsg(authMsg, '', 'ok');
      auth.sendOtp(email).then(function () {
        currentEmail = email;
        document.getElementById('otpTargetEmail').textContent = email;
        document.getElementById('otpStepEmail').classList.add('is-hidden');
        document.getElementById('otpStepCode').classList.remove('is-hidden');
        otpInput.value = '';
        otpInput.focus();
        setMsg(authMsg, '验证码已发送，请查收邮箱（含垃圾邮件箱）。', 'ok');
        startResendCooldown(60);
      }).catch(function (err) {
        setMsg(authMsg, translateAuthError(err), 'err');
        btnResend.disabled = false;
      }).then(function () {
        btnSend.disabled = false;
      });
    }

    btnSend.addEventListener('click', handleSend);
    emailInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') handleSend();
    });
    btnResend.addEventListener('click', handleSend);

    btnChange.addEventListener('click', function () {
      clearInterval(resendTimer);
      document.getElementById('otpStepCode').classList.add('is-hidden');
      document.getElementById('otpStepEmail').classList.remove('is-hidden');
      setMsg(authMsg, '', 'ok');
    });

    function handleVerify() {
      var code = otpInput.value.replace(/\D/g, '');
      otpInput.value = code;
      if (code.length < 6 || code.length > 10) {
        setMsg(authMsg, '请输入完整的数字验证码（6–8 位）', 'err');
        return;
      }
      btnVerify.disabled = true;
      setMsg(authMsg, '', 'ok');
      auth.verifyOtp(currentEmail, code).then(function () {
        var nextUrl = getSafeNext();
        if (nextUrl) {
          showToast('登录成功，正在跳转…');
          window.setTimeout(function () { window.location.href = nextUrl; }, 500);
        } else {
          showToast('登录成功');
        }
      }).catch(function (err) {
        setMsg(authMsg, translateAuthError(err), 'err');
      }).then(function () {
        btnVerify.disabled = false;
      });
    }

    btnVerify.addEventListener('click', handleVerify);
    otpInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') handleVerify();
    });

    document.getElementById('btnSaveGame').addEventListener('click', function () {
      var btn = document.getElementById('btnSaveGame');
      var msgEl = document.getElementById('gameMsg');
      var gid = document.getElementById('gameIdInput').value.trim();
      var guid = document.getElementById('gameUidInput').value.trim();
      btn.disabled = true;
      setMsg(msgEl, '', 'ok');
      auth.updateMyGameInfo(gid, guid).then(function (updated) {
        renderDashboard(updated);
        setMsg(msgEl, updated.uid_locked ? '已保存，游戏 UID 已锁定。' : '游戏昵称已保存。', 'ok');
        showToast('绑定信息已更新');
      }).catch(function (err) {
        setMsg(msgEl, translateAuthError(err), 'err');
      }).then(function () {
        btn.disabled = false;
      });
    });

    document.getElementById('btnSignOut').addEventListener('click', function () {
      auth.signOut().then(function () {
        showToast('已退出登录');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
