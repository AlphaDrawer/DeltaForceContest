/* ==========================================================================
   Delta Force Society, HKU — Admin Console Page Controller
   ========================================================================== */
(function () {
  'use strict';

  var site = window.DFS_SITE;
  var toastEl = document.getElementById('toast');
  var toastTimer = 0;
  var allMembers = [];
  var allRegs = [];
  var loadedOnce = false;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }

  // Prevent spreadsheet formula injection (leading whitespace, =, +, -, @, control chars, fullwidth variants)
  function csvCell(v) {
    var s = (v === null || typeof v === 'undefined') ? '' : String(v);
    if (/^[\s=+\-@\t\r\n＝＋－＠]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function updateKpis() {
    document.getElementById('kpiTotal').textContent = String(allMembers.length);
    document.getElementById('kpiStrong').textContent = String(allMembers.filter(function (m) { return m.verify_level === 'strong_verified'; }).length);
    document.getElementById('kpiWeak').textContent = String(allMembers.filter(function (m) { return m.verify_level === 'weak_verified'; }).length);
    document.getElementById('kpiExt').textContent = String(allMembers.filter(function (m) { return m.account_type === 'external'; }).length);
    var activeRegs = allRegs.filter(function (r) { return r.status === 'registered'; });
    var uniq = new Set(activeRegs.map(function (r) { return r.user_id; }));
    document.getElementById('kpiReg').textContent = String(uniq.size);
  }

  function renderMembers() {
    var auth = window.DFS_AUTH;
    var q = document.getElementById('memberSearch').value.trim().toLowerCase();
    var flt = document.getElementById('memberFilter').value;

    var filtered = allMembers.filter(function (m) {
      if (flt === 'hku' && m.account_type !== 'hku') return false;
      if (flt === 'external' && m.account_type !== 'external') return false;
      if (['strong_verified', 'weak_verified', 'unverified'].indexOf(flt) !== -1 && m.verify_level !== flt) return false;
      if (q) {
        var noStr = auth.formatMemberNo(m).toLowerCase();
        var hay = [m.email, m.game_id, m.game_uid || '', noStr, m.verify_note || ''].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var tbody = document.getElementById('membersTbody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="adm-empty">暂无匹配会员</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (m) {
      var isHku = m.account_type === 'hku';
      var noCtrl = isHku
        ? '<input type="number" min="1" class="adm-cell-input adm-no-input" data-field="member_no" value="' + (m.member_no || '') + '" />'
        : '<span style="color:var(--coyote-fde);font-weight:800;">' + site.escapeHtml(auth.formatMemberNo(m)) + '</span>';
      var unlockHtml = m.uid_locked
        ? '<label class="adm-unlock-label"><input type="checkbox" data-field="unlock_uid" /> 解锁 UID</label>'
        : '<div style="font-size:11px;color:rgba(215,208,202,0.55);margin-top:3px;">未锁定</div>';

      return (
        '<tr data-uid="' + site.escapeHtml(m.id) + '">' +
          '<td><div style="font-size:11px;color:var(--warm-gray);margin-bottom:4px;">' + site.escapeHtml(auth.formatMemberNo(m)) + '</div>' + noCtrl + '</td>' +
          '<td><div>' + site.escapeHtml(m.email) + '</div><div style="font-size:11px;color:rgba(215,208,202,0.65);margin-top:3px;">' + (isHku ? 'HKU 成员' : '校外队友') + (m.is_admin ? ' · <strong style="color:var(--alert-orange);">管理员</strong>' : '') + '</div></td>' +
          '<td><div style="font-weight:700;">' + site.escapeHtml(m.game_id || '（未填昵称）') + '</div><div style="font-size:11px;color:var(--brand-green);margin-top:2px;word-break:break-all;">' + site.escapeHtml(m.game_uid || '（未绑 UID）') + '</div>' + unlockHtml + '</td>' +
          '<td>' +
            '<select class="adm-cell-input" data-field="verify_level">' +
              '<option value="unverified"' + (m.verify_level === 'unverified' ? ' selected' : '') + '>unverified（未认证）</option>' +
              '<option value="weak_verified"' + (m.verify_level === 'weak_verified' ? ' selected' : '') + '>weak_verified（弱认证）</option>' +
              '<option value="strong_verified"' + (m.verify_level === 'strong_verified' ? ' selected' : '') + '>strong_verified（强认证）</option>' +
            '</select>' +
          '</td>' +
          '<td><input type="text" maxlength="500" class="adm-cell-input adm-note-input" data-field="verify_note" value="' + site.escapeHtml(m.verify_note || '') + '" placeholder="如 2026-12-26 微信核验学生证" /></td>' +
          '<td><button type="button" class="adm-save-btn" data-save="' + site.escapeHtml(m.id) + '">保存</button></td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('[data-save]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uid = btn.getAttribute('data-save');
        var tr = btn.closest('tr');
        var noInput = tr.querySelector('[data-field="member_no"]');
        var lvlSel = tr.querySelector('[data-field="verify_level"]');
        var noteInput = tr.querySelector('[data-field="verify_note"]');
        var unlockCb = tr.querySelector('[data-field="unlock_uid"]');

        btn.disabled = true;
        btn.textContent = '保存中…';
        auth.adminUpdateProfile({
          userId: uid,
          verifyLevel: lvlSel.value,
          verifyNote: noteInput.value.trim(),
          memberNo: noInput ? noInput.value : null,
          unlockUid: unlockCb ? unlockCb.checked : false
        }).then(function () {
          showToast('已更新会员档案');
          return loadMembers();
        }).catch(function (err) {
          showToast('保存失败：' + (err.message || err));
        }).then(function () {
          btn.disabled = false;
          btn.textContent = '保存';
        });
      });
    });
  }

  function renderRegs() {
    var auth = window.DFS_AUTH;
    var tbody = document.getElementById('regsTbody');
    var active = allRegs.filter(function (r) { return r.status === 'registered'; });
    var uniq = new Set(active.map(function (r) { return r.user_id; }));
    document.getElementById('regSummaryText').textContent = '有效去重报名：' + uniq.size + ' 人 / 共 ' + allRegs.length + ' 条记录';

    if (!allRegs.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="adm-empty">当前活动暂无报名记录</td></tr>';
      return;
    }
    tbody.innerHTML = allRegs.map(function (r) {
      var badge = auth.getVerifyBadge(r);
      var noStr = auth.formatMemberNo(r);
      var dt = r.created_at ? new Date(r.created_at).toLocaleString('zh-CN', { hour12: false }) : '--';
      return (
        '<tr>' +
          '<td>' + site.escapeHtml(noStr) + '</td>' +
          '<td>' + site.escapeHtml(r.email) + '</td>' +
          '<td>' + site.escapeHtml(r.game_id || '—') + '</td>' +
          '<td>' + site.escapeHtml(r.game_uid || '—') + '</td>' +
          '<td><span class="verify-badge ' + site.escapeHtml(badge.cls) + '">' + site.escapeHtml(badge.label) + '</span></td>' +
          '<td>' + (r.status === 'registered' ? '<span style="color:var(--brand-green);font-weight:800;">已报名</span>' : '<span style="color:var(--warm-gray);">已取消</span>') + '</td>' +
          '<td>' + site.escapeHtml(dt) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function loadMembers() {
    return window.DFS_AUTH.adminListProfiles().then(function (rows) {
      allMembers = rows;
      updateKpis();
      renderMembers();
    }).catch(function (err) {
      showToast('读取会员列表失败：' + (err.message || err));
    });
  }

  function loadRegs() {
    var slug = document.getElementById('regEventSelect').value;
    return window.DFS_AUTH.adminListRegistrations(slug).then(function (rows) {
      allRegs = rows;
      updateKpis();
      renderRegs();
    }).catch(function (err) {
      showToast('读取报名失败：' + (err.message || err));
    });
  }

  function exportCsv() {
    var slug = document.getElementById('regEventSelect').value;
    var active = allRegs.filter(function (r) { return r.status === 'registered'; });
    if (!active.length) {
      showToast('当前活动暂无有效报名记录可导出');
      return;
    }
    var header = ['member_no', 'email', 'game_id', 'game_uid', 'verify_level', 'registered_at'];
    var lines = [header.join(',')];
    active.forEach(function (r) {
      var noStr = window.DFS_AUTH.formatMemberNo(r);
      lines.push([
        csvCell(noStr),
        csvCell(r.email),
        csvCell(r.game_id || ''),
        // Trailing tab keeps pure-digit UID as text in Excel without triggering leading-char formula guard
        csvCell(r.game_uid ? (r.game_uid + '\t') : ''),
        csvCell(r.verify_level),
        csvCell(r.created_at || '')
      ].join(','));
    });
    // UTF-8 BOM for clean Excel Chinese display
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = slug + '_registrations_desensitized.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已导出脱敏 CSV（不含真名 / QQ）');
  }

  function boot() {
    var guardView = document.getElementById('guardView');
    var guardText = document.getElementById('guardText');
    var guardLogin = document.getElementById('guardLoginBtn');
    var guardHome = document.getElementById('guardHomeBtn');
    var panel = document.getElementById('adminPanel');

    // Anti-clickjacking guard: refuse privileged admin console inside embedded frames
    if (window.self !== window.top) {
      panel.classList.add('is-hidden');
      guardView.classList.remove('is-hidden');
      guardText.textContent = '安全限制：禁止在嵌套框架中加载管理后台，请直接在独立浏览器标签页打开。';
      guardLogin.classList.add('is-hidden');
      guardHome.classList.add('is-hidden');
      return;
    }

    var auth = window.DFS_AUTH;
    if (!auth) {
      guardText.textContent = '认证模块加载失败，请刷新页面重试。';
      return;
    }

    auth.onAuthChange(function (detail) {
      if (!detail.ready) return;
      if (!detail.user) {
        panel.classList.add('is-hidden');
        guardView.classList.remove('is-hidden');
        guardText.textContent = '请先使用管理员账号（@connect.hku.hk）登录后访问后台。';
        guardLogin.classList.remove('is-hidden');
        guardHome.classList.add('is-hidden');
        return;
      }
      if (!detail.profile || !detail.profile.is_admin) {
        panel.classList.add('is-hidden');
        guardView.classList.remove('is-hidden');
        guardText.textContent = '无权限访问：当前账号不是社团管理员。';
        guardLogin.classList.add('is-hidden');
        guardHome.classList.remove('is-hidden');
        return;
      }
      guardView.classList.add('is-hidden');
      panel.classList.remove('is-hidden');
      if (!loadedOnce) {
        loadedOnce = true;
        loadMembers();
        loadRegs();
      }
    });

    document.querySelectorAll('.adm-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-tab');
        document.querySelectorAll('.adm-tab').forEach(function (t) { t.classList.toggle('is-active', t === tab); });
        document.getElementById('paneMembers').classList.toggle('is-hidden', target !== 'members');
        document.getElementById('paneRegs').classList.toggle('is-hidden', target !== 'regs');
      });
    });

    document.getElementById('memberSearch').addEventListener('input', renderMembers);
    document.getElementById('memberFilter').addEventListener('change', renderMembers);
    document.getElementById('btnReloadMembers').addEventListener('click', loadMembers);
    document.getElementById('regEventSelect').addEventListener('change', loadRegs);
    document.getElementById('btnReloadRegs').addEventListener('click', loadRegs);
    document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
