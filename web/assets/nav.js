/* ==========================================================================
   Delta Force Society, HKU — Unified Site Shell & Shared Scoring Utilities
   ========================================================================== */
(function () {
  'use strict';

  const body = document.body;
  const rawBase = (body && body.dataset && body.dataset.base) ? body.dataset.base : '';
  const base = rawBase === '' ? '' : (rawBase.endsWith('/') ? rawBase : rawBase + '/');
  const activePage = (body && body.dataset && body.dataset.page) ? body.dataset.page : '';

  const homeHref = base === '' ? './' : base;
  const apexHref = base + 'events/apex-s12/';
  const eventsHref = base + 'events/';
  const guideHref = base + 'guide/';
  const accountHref = base + 'account/';
  const adminHref = base + 'admin/';
  const privacyHref = base + 'privacy/';

  function isSafeExternalUrl(url) {
    if (!url) return false;
    const trimmed = String(url).trim();
    if (!/^https:\/\/[^\s<>"'`]+$/i.test(trimmed)) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function resolvePath(p) {
    if (!p) return '';
    const trimmed = String(p).trim();
    if (/^(javascript:|vbscript:|data:)/i.test(trimmed)) return '';
    if (/^(https?:|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
    const clean = trimmed.replace(/^\.?\//, '');
    return base + clean;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (s) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s];
    });
  }

  function fmtScore(num) {
    if (!num && num !== 0) return '--';
    if (num >= 10000) {
      const wan = (num / 10000).toFixed(1).replace(/\.0$/, '');
      return wan + ' 万';
    }
    return Number(num).toLocaleString('en-US');
  }

  // Dense-rank leaderboard (1, 1, 1 -> 2 -> 3) per platform
  function computeLeaderboard(matches, platform) {
    const filtered = (matches || []).filter(function (m) {
      return m && m.platform === platform;
    });
    const bestByPlayer = new Map();

    for (let i = 0; i < filtered.length; i++) {
      const m = filtered[i];
      const players = m.players || [];
      for (let j = 0; j < players.length; j++) {
        const pid = players[j];
        const prev = bestByPlayer.get(pid);
        if (!prev || m.score > prev.score) {
          bestByPlayer.set(pid, {
            id: pid,
            score: m.score,
            tier: m.tier || '纵横巅峰',
            time: m.time || '--',
            rankInMatch: m.rank
          });
        }
      }
    }

    const list = Array.from(bestByPlayer.values()).sort(function (a, b) {
      return b.score - a.score;
    });

    let curRank = 0;
    let prevScore = null;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.score !== prevScore) {
        curRank += 1;
        prevScore = item.score;
        item.tied = false;
      } else {
        item.tied = true;
        if (i > 0) list[i - 1].tied = true;
      }
      item.rank = curRank;
    }
    return list;
  }

  function groupByRank(list) {
    const groups = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const last = groups[groups.length - 1];
      if (last && last.rank === item.rank) {
        last.players.push(item.id);
        if (last.tiers.indexOf(item.tier) === -1) last.tiers.push(item.tier);
        if (last.times.indexOf(item.time) === -1) last.times.push(item.time);
      } else {
        groups.push({
          rank: item.rank,
          score: item.score,
          players: [item.id],
          tiers: [item.tier],
          times: [item.time]
        });
      }
    }
    return groups;
  }

  function computeAchievements(matches, platform) {
    const filtered = (matches || []).filter(function (m) {
      return m && m.platform === platform;
    });
    function pickBest(filterFn, valFn, tieBreakFn) {
      const tb = tieBreakFn || function (m) { return m.score; };
      const cand = filtered.filter(filterFn);
      if (!cand.length) return null;
      cand.sort(function (a, b) {
        return (valFn(b) - valFn(a)) || (tb(b) - tb(a));
      });
      return cand[0];
    }

    const mSolo = pickBest(function (m) { return m.solo === true; }, function (m) { return m.score; });
    const mKills = pickBest(function (m) { return (m.kills || 0) > 0; }, function (m) { return m.kills; });
    const mLoot = pickBest(function (m) { return (m.loot || 0) > 0; }, function (m) { return m.loot; });
    const mClass = pickBest(function (m) { return m.classified === true; }, function (m) { return m.score; });
    const mFourth = pickBest(function (m) { return m.rank === 4; }, function (m) { return m.score; });

    return [
      { name: '单三魔王', cond: '单排关闭补齐最高队伍分', match: mSolo, val: mSolo ? fmtScore(mSolo.score) : '' },
      { name: '击败狂魔', cond: '单局队伍击败干员数最高', match: mKills, val: mKills ? (mKills.kills + ' 击败') : '' },
      { name: '天才鼠鼠', cond: '单局队伍带出物资分最高', match: mLoot, val: mLoot ? fmtScore(mLoot.loot) : '' },
      { name: '激战巅峰', cond: '巅峰绝密行动最高队伍分', match: mClass, val: mClass ? fmtScore(mClass.score) : '' },
      { name: '空悲切', cond: '单局第 4 名最高队伍积分', match: mFourth, val: mFourth ? fmtScore(mFourth.score) : '' }
    ];
  }

  function computeCountdownState(startIso, endIso, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const start = new Date(startIso).getTime();
    const end = new Date(endIso).getTime();

    let phase = 'live';
    let label = '活动进行中 · 距截榜还有';
    let badge = 'LIVE NOW';
    let diff = 0;

    if (now < start) {
      phase = 'upcoming';
      label = '距离开榜还有';
      badge = 'UPCOMING';
      diff = start - now;
    } else if (now <= end) {
      phase = 'live';
      label = '活动进行中 · 距截榜还有';
      badge = 'LIVE NOW';
      diff = end - now;
    } else {
      return {
        phase: 'ended',
        label: '活动已结束',
        badge: 'ARCHIVED',
        timerText: 'ENDED // 12.29'
      };
    }

    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const pad = function (n) { return String(n).padStart(2, '0'); };

    return {
      phase: phase,
      label: label,
      badge: badge,
      timerText: d + '天 ' + pad(h) + ':' + pad(m) + ':' + pad(s)
    };
  }

  const FALLBACK_CONFIG = {
    showLogo: true,
    updatedAt: '',
    startTime: '2026-12-18T12:00:00+08:00',
    endTime: '2026-12-29T02:00:00+08:00',
    links: {
      hkuSignup: 'https://wj.qq.com/s2/29046240/udy7/',
      externalSignup: 'https://wj.qq.com/s2/29046261/s04f/',
      scoreSubmit: 'https://wj.qq.com/s2/29116848/ixqg/',
      rulesPdf: 'assets/rules.pdf'
    }
  };

  window.DFS_SITE = {
    base: base,
    activePage: activePage,
    routes: {
      home: homeHref,
      apex: apexHref,
      events: eventsHref,
      guide: guideHref,
      account: accountHref,
      admin: adminHref,
      privacy: privacyHref
    },
    FALLBACK_CONFIG: FALLBACK_CONFIG,
    isSafeExternalUrl: isSafeExternalUrl,
    resolvePath: resolvePath,
    escapeHtml: escapeHtml,
    fmtScore: fmtScore,
    computeLeaderboard: computeLeaderboard,
    groupByRank: groupByRank,
    computeAchievements: computeAchievements,
    computeCountdownState: computeCountdownState
  };

  const hasActiveEvent = Date.now() <= new Date('2027-01-02T20:00:00+08:00').getTime();
  const normalizedNavPage = activePage === 'apex-s12' ? 'events' : activePage;

  const NAV_ITEMS = [
    { id: 'home', label: '主页', en: 'HOME', href: homeHref, featured: false },
    { id: 'events', label: '活动中心', en: 'EVENTS', href: eventsHref, featured: hasActiveEvent },
    { id: 'guide', label: '社员指南', en: 'GUIDE', href: guideHref, featured: false }
  ];

  function buildNavHtml() {
    const desktopLinks = NAV_ITEMS.map(function (item) {
      const cls = ['nav-link'];
      if (item.id === normalizedNavPage) cls.push('is-active');
      if (item.featured) cls.push('is-featured');
      const dot = item.featured ? '<span class="nav-live-dot" aria-hidden="true"></span>' : '';
      const aria = item.id === normalizedNavPage ? ' aria-current="page"' : '';
      return '<a class="' + cls.join(' ') + '" href="' + item.href + '"' + aria + '>' + dot + '<span>' + item.label + '</span></a>';
    }).join('');

    const drawerLinks = NAV_ITEMS.map(function (item) {
      const cls = ['nav-drawer-link'];
      if (item.id === normalizedNavPage) cls.push('is-active');
      const dot = item.featured ? '<span class="nav-live-dot" aria-hidden="true"></span>' : '';
      const aria = item.id === normalizedNavPage ? ' aria-current="page"' : '';
      return '<a class="' + cls.join(' ') + '" href="' + item.href + '"' + aria + '>' +
        '<span class="nav-drawer-link-left">' + dot + '<span>' + item.label + '</span></span>' +
        '<span class="nav-drawer-link-en">' + item.en + '</span>' +
      '</a>';
    }).join('');

    return (
      '<header class="site-nav" id="siteNav">' +
        '<div class="container site-nav-inner">' +
          '<a class="nav-brand" href="' + homeHref + '" aria-label="香港大学打洲社 主页">' +
            '<span class="nav-hku-pill">HKU</span>' +
            '<img class="nav-brand-logo" src="' + base + 'assets/logo_green.png" alt="打洲社" />' +
            '<span class="nav-brand-sep" aria-hidden="true"></span>' +
            '<span class="nav-brand-en">DELTA FORCE SOCIETY</span>' +
          '</a>' +
          '<div class="nav-right">' +
            '<nav class="nav-links" aria-label="主导航">' + desktopLinks + '</nav>' +
            '<div class="nav-auth-slot" id="navAuthSlot">' +
              '<a class="nav-login-btn' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '">登录</a>' +
            '</div>' +
            '<button class="nav-toggle" id="navToggle" type="button" aria-expanded="false" aria-controls="navDrawer" aria-label="展开导航菜单">' +
              '<span class="nav-toggle-bars" aria-hidden="true"><span></span><span></span></span>' +
              '<span>MENU</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
        '<nav class="nav-drawer" id="navDrawer" aria-label="移动端主导航">' +
          '<div class="nav-drawer-list">' + drawerLinks + '</div>' +
          '<div class="nav-drawer-auth" id="navDrawerAuth">' +
            '<a class="nav-drawer-link' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '">' +
              '<span class="nav-drawer-link-left"><span>登录 / 社员账号</span></span>' +
              '<span class="nav-drawer-link-en">ACCOUNT</span>' +
            '</a>' +
          '</div>' +
          '<a class="nav-drawer-privacy' + (activePage === 'privacy' ? ' is-active' : '') + '" href="' + privacyHref + '">' +
            '<span>隐私与数据使用规范</span>' +
            '<span class="nav-drawer-link-en">PRIVACY</span>' +
          '</a>' +
        '</nav>' +
      '</header>'
    );
  }

  function buildFooterHtml() {
    const miniLinks = NAV_ITEMS.map(function (item) {
      return '<a href="' + item.href + '">' + item.label + '</a>';
    }).join('') + '<a href="' + privacyHref + '">隐私与数据规范</a>';

    return (
      '<footer class="site-footer">' +
        '<a class="footer-left" href="' + homeHref + '">HKU</a>' +
        '<div class="footer-mid">' +
          '<div class="footer-brand-line">' +
            '<strong>▸▸ DELTA FORCE SOCIETY, HKU</strong>' +
            '<span>// 洲同学，打洲吗</span>' +
            '<a class="footer-privacy-mob" href="' + privacyHref + '">隐私规范</a>' +
          '</div>' +
          '<div class="footer-nav-mini">' + miniLinks + '</div>' +
        '</div>' +
        '<div class="footer-right">// 2026.12</div>' +
      '</footer>'
    );
  }

  function mountShell() {
    const navMount = document.getElementById('site-nav-mount');
    if (navMount) {
      navMount.outerHTML = buildNavHtml();
    } else if (body) {
      body.insertAdjacentHTML('afterbegin', buildNavHtml());
    }

    const footerMount = document.getElementById('site-footer-mount');
    if (footerMount) {
      footerMount.outerHTML = buildFooterHtml();
    }

    const navEl = document.getElementById('siteNav');
    const toggleBtn = document.getElementById('navToggle');
    if (!navEl || !toggleBtn) return;

    function setOpen(open) {
      navEl.classList.toggle('menu-open', open);
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!navEl.classList.contains('menu-open'));
    });

    document.addEventListener('click', function (e) {
      if (navEl.classList.contains('menu-open') && !navEl.contains(e.target)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navEl.classList.contains('menu-open')) {
        setOpen(false);
        toggleBtn.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 768 && navEl.classList.contains('menu-open')) {
        setOpen(false);
      }
    });
  }

  function renderNavAuth(detail) {
    const slot = document.getElementById('navAuthSlot');
    const drawerAuth = document.getElementById('navDrawerAuth');
    const user = detail && detail.user;
    const profile = detail && detail.profile;
    const auth = window.DFS_AUTH;

    if (!user || !auth) {
      if (slot) {
        slot.innerHTML = '<a class="nav-login-btn' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '">登录</a>';
      }
      if (drawerAuth) {
        drawerAuth.innerHTML =
          '<a class="nav-drawer-link' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '">' +
            '<span class="nav-drawer-link-left"><span>登录 / 社员账号</span></span>' +
            '<span class="nav-drawer-link-en">ACCOUNT</span>' +
          '</a>';
      }
      return;
    }

    const shortNo = profile ? auth.formatShortNo(profile) : '账号';
    const badge = profile ? auth.getVerifyBadge(profile) : { label: '加载中', cls: 'is-weak' };
    const isAdmin = Boolean(profile && profile.is_admin);

    if (slot) {
      slot.innerHTML =
        '<a class="nav-account-pill' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '" title="进入社员账号中心">' +
          '<span class="nav-account-no">' + escapeHtml(shortNo) + '</span>' +
          '<span class="verify-badge ' + escapeHtml(badge.cls) + '">' + escapeHtml(badge.shortLabel || badge.label) + '</span>' +
        '</a>' +
        (isAdmin ? '<a class="nav-admin-link' + (activePage === 'admin' ? ' is-active' : '') + '" href="' + adminHref + '">管理</a>' : '');
    }

    if (drawerAuth) {
      drawerAuth.innerHTML =
        '<a class="nav-drawer-link' + (activePage === 'account' ? ' is-active' : '') + '" href="' + accountHref + '">' +
          '<span class="nav-drawer-link-left"><span>' + escapeHtml(shortNo) + '</span><span class="verify-badge ' + escapeHtml(badge.cls) + '">' + escapeHtml(badge.label) + '</span></span>' +
          '<span class="nav-drawer-link-en">ACCOUNT</span>' +
        '</a>' +
        (isAdmin
          ? '<a class="nav-drawer-link' + (activePage === 'admin' ? ' is-active' : '') + '" href="' + adminHref + '">' +
              '<span class="nav-drawer-link-left"><span>管理后台</span></span>' +
              '<span class="nav-drawer-link-en" style="color:var(--alert-orange);">ADMIN</span>' +
            '</a>'
          : '');
    }
  }

  window.addEventListener('dfs:auth-updated', function (e) {
    renderNavAuth(e && e.detail ? e.detail : null);
  });

  mountShell();
})();
