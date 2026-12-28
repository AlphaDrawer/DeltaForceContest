/* ==========================================================================
   Delta Force Society, HKU — Events Hub Page Controller
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;

  // Extensible catalog — only formally approved and published events belong here.
  const EVENTS_CATALOG = [
    {
      id: 'newyear-2027',
      season: 'NEW YEAR // 2027',
      title: '过三爆四，劲过新春',
      windowLabel: '12.29 12:00 – 01.02 20:00 · 跨年元旦福利挑战（需强认证）',
      desc: '官方审批通过跨年挑战！烽火地带最接近 342,027、全面战场 K/D 最接近 4.30、全员 UID 去重抽奖，共送出 3 张通行证（已有通行证可改领下赛季）。',
      href: 'newyear-2027/',
      startTime: '2026-12-29T12:00:00+08:00',
      endTime: '2027-01-02T20:00:00+08:00',
      defaultStatus: 'live'
    },
    {
      id: 'apex-s12',
      season: 'S12 // 2026.12',
      title: 'S12 纵横巅峰赛',
      windowLabel: '12.18 12:00 – 12.29 02:00 · 跨双周末自由冲榜',
      desc: '香港大学打洲社校内冲榜赛。PC 端与移动端独立分榜，单/双/三排均可跨队多次提交，取个人最高单局队伍积分参与排名。',
      href: 'apex-s12/',
      dataSource: '../data/scores.json',
      defaultStatus: 'live'
    }
  ];

  let currentFilter = 'all';
  let apexConfig = site.FALLBACK_CONFIG;
  let apexMatches = [];
  let nyRegCount = null;

  function getEventStatus(ev) {
    if (ev.id === 'apex-s12') {
      const cd = site.computeCountdownState(apexConfig.startTime, apexConfig.endTime);
      return cd.phase === 'ended' ? 'archived' : 'live';
    }
    if (ev.id === 'newyear-2027') {
      const cd = site.computeCountdownState(ev.startTime, ev.endTime);
      return cd.phase === 'ended' ? 'archived' : 'live';
    }
    return ev.defaultStatus;
  }

  function formatLeaderLine(label, cls, board) {
    if (!board.length) {
      return '<div class="ec-leader-line"><span class="ec-leader-tag ' + cls + '">' + label + '</span><span>暂无人上榜</span></div>';
    }
    const groups = site.groupByRank(board);
    const top = groups[0];
    return (
      '<div class="ec-leader-line">' +
        '<span class="ec-leader-tag ' + cls + '">' + label + '</span>' +
        '<strong>' + site.escapeHtml(top.players.join(' / ')) + '</strong>' +
        '<span>· ' + site.fmtScore(top.score) + '（' + site.escapeHtml(top.tiers.join(' / ')) + '）</span>' +
      '</div>'
    );
  }

  function renderEvents() {
    const statuses = EVENTS_CATALOG.map(function (ev) { return { ev: ev, status: getEventStatus(ev) }; });
    const cntAll = statuses.length;
    const cntLive = statuses.filter(function (x) { return x.status === 'live'; }).length;
    const cntArchived = statuses.filter(function (x) { return x.status === 'archived'; }).length;

    document.getElementById('cntAll').textContent = String(cntAll);
    document.getElementById('cntLive').textContent = String(cntLive);
    document.getElementById('cntArchived').textContent = String(cntArchived);

    const visible = statuses.filter(function (x) {
      if (currentFilter === 'all') return true;
      return x.status === currentFilter;
    });

    const grid = document.getElementById('eventsGrid');
    if (!visible.length) {
      grid.innerHTML =
        '<div class="events-empty">' +
          '<div class="events-empty-en">NO ARCHIVED EVENTS // 暂无记录</div>' +
          '<div class="events-empty-cn">' + (currentFilter === 'archived' ? '暂无往期归档活动' : '当前筛选条件下暂无活动') + '</div>' +
        '</div>';
      return;
    }

    const cd = site.computeCountdownState(apexConfig.startTime, apexConfig.endTime);
    const pcBoard = site.computeLeaderboard(apexMatches, 'PC');
    const mobBoard = site.computeLeaderboard(apexMatches, 'MOBILE');
    const playerSet = new Set();
    apexMatches.forEach(function (m) { (m.players || []).forEach(function (p) { playerSet.add(p); }); });

    grid.innerHTML = visible.map(function (item) {
      const ev = item.ev;
      const isEnded = item.status === 'archived';
      if (ev.id === 'newyear-2027') {
        const nyCd = site.computeCountdownState(ev.startTime, ev.endTime);
        return (
          '<article class="event-card">' +
            '<div class="ec-media is-ny">' +
              '<div class="ec-media-wm" aria-hidden="true">2027</div>' +
              '<div class="ec-media-top">' +
                '<span class="ec-season-tag">' + site.escapeHtml(ev.season) + '</span>' +
                '<span class="ec-auth-pill">需强认证</span>' +
              '</div>' +
              '<div class="ec-ny-hero-stat">' +
                '<div class="ec-ny-hero-k">OFFICIAL APPROVED // 3 PASSES</div>' +
                '<div class="ec-ny-hero-v">342,027 · K/D 4.30</div>' +
              '</div>' +
            '</div>' +
            '<div class="ec-body">' +
              '<div>' +
                '<div class="ec-window">' + site.escapeHtml(ev.windowLabel) + '</div>' +
                '<h2 class="ec-title">' + site.escapeHtml(ev.title) + '</h2>' +
                '<p class="ec-desc">' + site.escapeHtml(ev.desc) + '</p>' +
                '<div class="ec-stats">' +
                  '<div class="ec-stat"><div class="ec-stat-k">奖池总计</div><div class="ec-stat-v is-green">3 张通行证</div></div>' +
                  '<div class="ec-stat"><div class="ec-stat-k">已报名人数</div><div class="ec-stat-v" id="nyEvRegStat">' + (nyRegCount === null ? '--' : (nyRegCount + ' 人')) + '</div></div>' +
                  '<div class="ec-stat"><div class="ec-stat-k">准入条件</div><div class="ec-stat-v">强认证</div></div>' +
                  '<div class="ec-stat"><div class="ec-stat-k">参与方式</div><div class="ec-stat-v">一键报名+问卷</div></div>' +
                '</div>' +
              '</div>' +
              '<div class="ec-actions">' +
                '<span class="ec-countdown" id="nyEvCdText">' + site.escapeHtml(nyCd.label + ' · ' + nyCd.timerText) + '</span>' +
                '<a class="ec-cta" href="' + site.escapeHtml(ev.href) + '"><span>进入活动报名页</span><span aria-hidden="true">→</span></a>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }

      return (
        '<article class="event-card">' +
          '<div class="ec-media">' +
            '<div class="ec-media-wm" aria-hidden="true">APEX</div>' +
            '<img class="ec-media-op" src="../assets/hero_operator.webp" alt="" aria-hidden="true" />' +
            '<div class="ec-media-top">' +
              '<span class="ec-season-tag">' + site.escapeHtml(ev.season) + '</span>' +
              '<span class="ec-phase-pill ' + (isEnded ? 'is-ended' : '') + '">' +
                '<span class="ec-phase-dot"></span>' +
                '<span>' + site.escapeHtml(cd.badge) + '</span>' +
              '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ec-body">' +
            '<div>' +
              '<div class="ec-window">' + site.escapeHtml(ev.windowLabel) + '</div>' +
              '<h2 class="ec-title">' + site.escapeHtml(ev.title) + '</h2>' +
              '<p class="ec-desc">' + site.escapeHtml(ev.desc) + '</p>' +
              '<div class="ec-stats">' +
                '<div class="ec-stat"><div class="ec-stat-k">有效对局</div><div class="ec-stat-v">' + apexMatches.length + '</div></div>' +
                '<div class="ec-stat"><div class="ec-stat-k">上榜选手</div><div class="ec-stat-v">' + playerSet.size + '</div></div>' +
                '<div class="ec-stat"><div class="ec-stat-k">赛道</div><div class="ec-stat-v is-green">PC / 移动</div></div>' +
                '<div class="ec-stat"><div class="ec-stat-k">最近更新</div><div class="ec-stat-v is-green">' + site.escapeHtml(apexConfig.updatedAt || '待开榜') + '</div></div>' +
              '</div>' +
              '<div class="ec-leaders">' +
                formatLeaderLine('PC 榜首', '', pcBoard) +
                formatLeaderLine('移动榜首', 'is-mob', mobBoard) +
              '</div>' +
            '</div>' +
            '<div class="ec-actions">' +
              '<span class="ec-countdown" id="evCdText">' + site.escapeHtml(cd.label + ' · ' + cd.timerText) + '</span>' +
              '<a class="ec-cta" href="' + site.escapeHtml(ev.href) + '"><span>进入赛事专题页</span><span aria-hidden="true">→</span></a>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  document.querySelectorAll('.filter-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      currentFilter = tab.dataset.filter;
      document.querySelectorAll('.filter-tab').forEach(function (t) {
        t.classList.toggle('is-active', t === tab);
      });
      renderEvents();
    });
  });

  function tickCountdown() {
    const el = document.getElementById('evCdText');
    if (el) {
      const cd = site.computeCountdownState(apexConfig.startTime, apexConfig.endTime);
      el.textContent = cd.label + ' · ' + cd.timerText;
    }
    const nyEl = document.getElementById('nyEvCdText');
    if (nyEl) {
      const nyCd = site.computeCountdownState('2026-12-29T12:00:00+08:00', '2027-01-02T20:00:00+08:00');
      nyEl.textContent = nyCd.label + ' · ' + nyCd.timerText;
    }
  }

  async function init() {
    try {
      const res = await fetch('../data/scores.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.config) apexConfig = Object.assign({}, site.FALLBACK_CONFIG, json.config);
        if (Array.isArray(json.matches)) apexMatches = json.matches;
      }
    } catch (e) {
      // Offline file:// fallback
    }
    renderEvents();
    if (window.DFS_AUTH) {
      window.DFS_AUTH.getEventStats('newyear-2027').then(function (st) {
        nyRegCount = st.registered_count;
        const statEl = document.getElementById('nyEvRegStat');
        if (statEl) statEl.textContent = nyRegCount + ' 人';
      }).catch(function () {});
    }
    setInterval(tickCountdown, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
