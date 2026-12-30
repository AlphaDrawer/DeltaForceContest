/* ==========================================================================
   Delta Force Society, HKU — Events Hub Page Controller
   Category tabs: all | tournament | community (active events auto-sorted first)
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;
  const VALID_CATS = ['all', 'tournament', 'community'];

  const EVENTS_CATALOG = [
    {
      id: 'newyear-2027',
      category: 'community',
      categoryLabel: '社群活动',
      title: '过三爆四，劲过新春',
      desc: '控分挑战 + 全员抽奖，共送出 3 张通行证。',
      dateRange: '12.29 – 01.02',
      href: 'newyear-2027/',
      startTime: '2026-12-29T12:00:00+08:00',
      endTime: '2027-01-02T20:00:00+08:00'
    },
    {
      id: 'apex-s12',
      category: 'tournament',
      categoryLabel: '赛事活动',
      title: 'S12 纵横巅峰赛',
      desc: 'PC / 移动端双端独立冲榜，查看终榜与五大成就。',
      dateRange: '12.18 – 12.29',
      href: 'apex-s12/',
      startTime: '2026-12-18T12:00:00+08:00',
      endTime: '2026-12-29T02:00:00+08:00'
    }
  ];

  function getInitialCategory() {
    try {
      const cat = (new URLSearchParams(window.location.search).get('cat') || '').trim().toLowerCase();
      if (VALID_CATS.indexOf(cat) !== -1) return cat;
    } catch (_) {}
    return 'all';
  }

  let currentCat = getInitialCategory();
  let apexConfig = site.FALLBACK_CONFIG;
  let apexMatches = [];
  let nyRegCount = null;

  function getPhaseInfo(ev) {
    const start = ev.id === 'apex-s12' ? apexConfig.startTime : ev.startTime;
    const end = ev.id === 'apex-s12' ? apexConfig.endTime : ev.endTime;
    const cd = site.computeCountdownState(start, end);
    const ended = cd.phase === 'ended';
    const stateLabel = ended ? '已结束' : (cd.phase === 'upcoming' ? '即将开启' : '进行中');
    const shortTimer = ended
      ? (ev.dateRange + ' · 已结束')
      : (cd.phase === 'upcoming' ? ('距开启 ' + cd.timerText) : ('剩余 ' + cd.timerText));
    return { phase: cd.phase, ended: ended, stateLabel: stateLabel, shortTimer: shortTimer, order: ended ? 1 : 0 };
  }

  function syncTabActive() {
    document.querySelectorAll('.ui-tab[data-cat]').forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.cat === currentCat);
    });
  }

  function renderEvents() {
    syncTabActive();

    const cntAll = EVENTS_CATALOG.length;
    const cntTournament = EVENTS_CATALOG.filter(function (x) { return x.category === 'tournament'; }).length;
    const cntCommunity = EVENTS_CATALOG.filter(function (x) { return x.category === 'community'; }).length;

    document.getElementById('cntAll').textContent = String(cntAll);
    document.getElementById('cntTournament').textContent = String(cntTournament);
    document.getElementById('cntCommunity').textContent = String(cntCommunity);

    const visible = EVENTS_CATALOG
      .map(function (ev) { return { ev: ev, info: getPhaseInfo(ev) }; })
      .filter(function (item) {
        return currentCat === 'all' || item.ev.category === currentCat;
      })
      .sort(function (a, b) {
        return a.info.order - b.info.order;
      });

    const totalNote = document.getElementById('eventsTotalNote');
    if (totalNote) {
      const catNames = { all: '全部活动', tournament: '赛事活动', community: '社群活动' };
      totalNote.textContent = (catNames[currentCat] || '活动') + ' · 共 ' + visible.length + ' 项（进行中优先）';
    }

    const grid = document.getElementById('eventsGrid');
    if (!visible.length) {
      grid.innerHTML =
        '<div class="ui-empty-box">' +
          '<div class="ui-empty-en">NO EVENTS</div>' +
          '<div class="ui-empty-cn">该分类下暂无活动</div>' +
        '</div>';
      return;
    }

    grid.innerHTML = visible.map(function (item) {
      const ev = item.ev;
      const info = item.info;
      const cardCls = 'event-card' + (info.ended ? ' is-ended-card' : '');
      const stateCls = 'ec-state-pill' + (info.ended ? ' is-ended' : '');

      if (ev.id === 'newyear-2027') {
        const regText = nyRegCount === null ? '已报名 --' : ('已报名 ' + nyRegCount + ' 人');
        return (
          '<article class="' + cardCls + '">' +
            '<div class="ec-media is-ny">' +
              '<div class="ec-media-wm" aria-hidden="true">2027</div>' +
              '<div class="ec-media-top">' +
                '<span class="ec-cat-pill is-community">' + site.escapeHtml(ev.categoryLabel) + '</span>' +
                '<span class="' + stateCls + '"><span class="ec-state-dot" aria-hidden="true"></span><span>' + site.escapeHtml(info.stateLabel) + '</span></span>' +
              '</div>' +
              '<div class="ec-ny-highlight">' +
                '<div class="ec-ny-k">3 张通行证</div>' +
                '<div class="ec-ny-v">342,027 · K/D 4.30</div>' +
              '</div>' +
            '</div>' +
            '<div class="ec-body">' +
              '<div>' +
                '<h2 class="ec-title">' + site.escapeHtml(ev.title) + '</h2>' +
                '<p class="ec-desc">' + site.escapeHtml(ev.desc) + '</p>' +
                '<div class="ec-meta-chips">' +
                  '<span class="ec-chip">' + site.escapeHtml(ev.dateRange) + '</span>' +
                  '<span class="ec-chip is-green">3 张通行证</span>' +
                  '<span class="ec-chip" id="nyEvRegChip">' + site.escapeHtml(regText) + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="ec-actions">' +
                '<span class="ec-countdown" id="nyEvCdText">' + site.escapeHtml(info.shortTimer) + '</span>' +
                '<a class="ui-btn ui-btn-primary" href="' + site.escapeHtml(ev.href) + '">' + (info.ended ? '查看详情 →' : '立即参与 →') + '</a>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }

      return (
        '<article class="' + cardCls + '">' +
          '<div class="ec-media">' +
            '<div class="ec-media-wm" aria-hidden="true">APEX</div>' +
            '<img class="ec-media-op" src="../assets/hero_operator.webp" alt="" aria-hidden="true" />' +
            '<div class="ec-media-top">' +
              '<span class="ec-cat-pill is-tournament">' + site.escapeHtml(ev.categoryLabel) + '</span>' +
              '<span class="' + stateCls + '"><span class="ec-state-dot" aria-hidden="true"></span><span>' + site.escapeHtml(info.stateLabel) + '</span></span>' +
            '</div>' +
          '</div>' +
          '<div class="ec-body">' +
            '<div>' +
              '<h2 class="ec-title">' + site.escapeHtml(ev.title) + '</h2>' +
              '<p class="ec-desc">' + site.escapeHtml(ev.desc) + '</p>' +
              '<div class="ec-meta-chips">' +
                '<span class="ec-chip">' + site.escapeHtml(ev.dateRange) + '</span>' +
                '<span class="ec-chip is-green">PC / 移动端</span>' +
                '<span class="ec-chip" id="apexEvMatchesChip">' + apexMatches.length + ' 局有效战绩</span>' +
              '</div>' +
            '</div>' +
            '<div class="ec-actions">' +
              '<span class="ec-countdown" id="evCdText">' + site.escapeHtml(info.shortTimer) + '</span>' +
              '<a class="ui-btn ' + (info.ended ? 'ui-btn-ghost' : 'ui-btn-primary') + '" href="' + site.escapeHtml(ev.href) + '">' + (info.ended ? '查看终榜 →' : '立即参与 →') + '</a>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  document.querySelectorAll('.ui-tab[data-cat]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      const nextCat = tab.dataset.cat;
      if (VALID_CATS.indexOf(nextCat) === -1) return;
      currentCat = nextCat;
      try {
        const url = new URL(window.location.href);
        if (currentCat === 'all') url.searchParams.delete('cat');
        else url.searchParams.set('cat', currentCat);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch (_) {}
      renderEvents();
    });
  });

  function tickCountdown() {
    const apexEv = EVENTS_CATALOG.find(function (e) { return e.id === 'apex-s12'; });
    const nyEv = EVENTS_CATALOG.find(function (e) { return e.id === 'newyear-2027'; });
    const apexEl = document.getElementById('evCdText');
    if (apexEl && apexEv) apexEl.textContent = getPhaseInfo(apexEv).shortTimer;
    const nyEl = document.getElementById('nyEvCdText');
    if (nyEl && nyEv) nyEl.textContent = getPhaseInfo(nyEv).shortTimer;
  }

  async function init() {
    renderEvents();
    try {
      const res = await fetch('../data/scores.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.config) apexConfig = Object.assign({}, site.FALLBACK_CONFIG, json.config);
        if (Array.isArray(json.matches)) apexMatches = json.matches;
        const mChip = document.getElementById('apexEvMatchesChip');
        if (mChip) mChip.textContent = apexMatches.length + ' 局有效战绩';
      }
    } catch (_) {}

    if (window.DFS_AUTH) {
      window.DFS_AUTH.getEventStats('newyear-2027').then(function (st) {
        nyRegCount = st.registered_count;
        const rChip = document.getElementById('nyEvRegChip');
        if (rChip) rChip.textContent = '已报名 ' + nyRegCount + ' 人';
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
