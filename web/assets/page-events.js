/* ==========================================================================
   Delta Force Society, HKU — Events Hub Page Controller
   Loads catalog from ../data/events.json (supports hidden flagship entries)
   Category tabs: all | tournament | community (active events auto-sorted first)
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;
  const VALID_CATS = ['all', 'tournament', 'community'];
  const ASSET_VERSION = '20270102a';

  const FALLBACK_EVENTS = [
    {
      id: 'newyear-2027',
      visible: true,
      tier: 'standard',
      category: 'community',
      categoryLabel: '社群活动',
      title: '过三爆四，劲过新春',
      desc: '在烽火地带成功撤离且带出物资价值最接近 342,027，或在全面战场单局 K/D 最接近 4.30，即可赢得对应模式的赛季通行证；所有提交有效截图的同学还会自动参与抽奖，再送出 1 张通行证。',
      dateRange: '12.29 – 01.02',
      href: 'newyear-2027/',
      coverImage: '../assets/event_ny_dwolf.webp',
      startTime: '2026-12-29T12:00:00+08:00',
      endTime: '2027-01-02T20:00:00+08:00'
    },
    {
      id: 'apex-s12',
      visible: true,
      tier: 'standard',
      category: 'tournament',
      categoryLabel: '赛事活动',
      title: 'S12 纵横巅峰赛',
      desc: '面向港大及校外固排队友的校内冲榜赛，PC 端与移动端分开排名，提交个人单局最高队伍积分即可角逐前排与五项趣味成就。',
      dateRange: '12.18 – 12.29',
      href: 'apex-s12/',
      coverImage: '../assets/hero_operator.webp',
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

  let catalog = FALLBACK_EVENTS.slice();
  let currentCat = getInitialCategory();
  let apexConfig = site.FALLBACK_CONFIG;
  let apexMatches = [];
  let nyRegCount = null;

  function getVisibleEvents() {
    return catalog.filter(function (ev) { return ev && ev.visible !== false; });
  }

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
    const activeCatalog = getVisibleEvents();

    const cntAll = activeCatalog.length;
    const cntTournament = activeCatalog.filter(function (x) { return x.category === 'tournament'; }).length;
    const cntCommunity = activeCatalog.filter(function (x) { return x.category === 'community'; }).length;

    document.getElementById('cntAll').textContent = String(cntAll);
    document.getElementById('cntTournament').textContent = String(cntTournament);
    document.getElementById('cntCommunity').textContent = String(cntCommunity);

    const visible = activeCatalog
      .map(function (ev) { return { ev: ev, info: getPhaseInfo(ev) }; })
      .filter(function (item) {
        return currentCat === 'all' || item.ev.category === currentCat;
      })
      .sort(function (a, b) {
        const tierA = a.ev.tier === 'flagship' && !a.info.ended ? -1 : 0;
        const tierB = b.ev.tier === 'flagship' && !b.info.ended ? -1 : 0;
        return (a.info.order - b.info.order) || (tierA - tierB);
      });

    const totalNote = document.getElementById('eventsTotalNote');
    if (totalNote) {
      totalNote.textContent = '共 ' + visible.length + ' 项';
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
      const isFlagship = ev.tier === 'flagship';
      const isNy = ev.id === 'newyear-2027';
      const cardCls = 'event-card' + (isFlagship ? ' is-flagship' : '') + (info.ended ? ' is-ended-card' : '');
      const mediaCls = 'ec-media' + (isFlagship ? ' is-flagship' : (isNy ? ' is-ny' : ''));
      const catCls = 'ec-cat-pill ' + (isFlagship ? 'is-flagship' : (ev.category === 'community' ? 'is-community' : 'is-tournament'));
      const stateCls = 'ec-state-pill' + (info.ended ? ' is-ended' : '');
      const wmText = isFlagship ? 'PRO' : (isNy ? '2027' : 'APEX');
      const coverSrc = ev.coverImage ? site.escapeHtml(ev.coverImage) : '';
      const coverImgHtml = coverSrc
        ? '<img class="ec-media-op" src="' + coverSrc + '" alt="" loading="lazy" decoding="async" aria-hidden="true" />'
        : '';

      let statChipHtml = '';
      if (isNy) {
        const regText = nyRegCount === null ? '已报名 --' : ('已报名 ' + nyRegCount + ' 人');
        statChipHtml = '<span class="ec-chip" id="nyEvRegChip">' + site.escapeHtml(regText) + '</span>';
      } else if (ev.id === 'apex-s12') {
        statChipHtml = '<span class="ec-chip" id="apexEvMatchesChip">' + apexMatches.length + ' 局有效战绩</span>';
      }

      const safeHref = ev.href ? site.escapeHtml(ev.href) : '#';
      const ctaLabel = info.ended ? (ev.category === 'tournament' ? '查看终榜 →' : '查看详情 →') : '立即参与 →';
      const ctaCls = info.ended ? 'ui-btn ui-btn-ghost' : 'ui-btn ui-btn-primary';
      const cdId = isNy ? 'nyEvCdText' : (ev.id === 'apex-s12' ? 'evCdText' : '');

      return (
        '<article class="' + cardCls + '" data-event-id="' + site.escapeHtml(ev.id) + '">' +
          '<div class="' + mediaCls + '">' +
            '<div class="ec-media-wm" aria-hidden="true">' + wmText + '</div>' +
            coverImgHtml +
            '<div class="ec-media-top">' +
              '<span class="' + catCls + '">' + site.escapeHtml(ev.categoryLabel || '') + '</span>' +
              '<span class="' + stateCls + '"><span class="ec-state-dot" aria-hidden="true"></span><span>' + site.escapeHtml(info.stateLabel) + '</span></span>' +
            '</div>' +
          '</div>' +
          '<div class="ec-body">' +
            '<div>' +
              '<h2 class="ec-title">' + site.escapeHtml(ev.title) + '</h2>' +
              '<p class="ec-desc">' + site.escapeHtml(ev.desc) + '</p>' +
              '<div class="ec-meta-chips">' +
                '<span class="ec-chip">' + site.escapeHtml(ev.dateRange || '待定') + '</span>' +
                statChipHtml +
              '</div>' +
            '</div>' +
            '<div class="ec-actions">' +
              '<span class="ec-countdown"' + (cdId ? ' id="' + cdId + '"' : '') + '>' + site.escapeHtml(info.shortTimer) + '</span>' +
              '<a class="' + ctaCls + '" href="' + safeHref + '">' + ctaLabel + '</a>' +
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
    const visible = getVisibleEvents();
    const apexEv = visible.find(function (e) { return e.id === 'apex-s12'; });
    const nyEv = visible.find(function (e) { return e.id === 'newyear-2027'; });
    const apexEl = document.getElementById('evCdText');
    if (apexEl && apexEv) apexEl.textContent = getPhaseInfo(apexEv).shortTimer;
    const nyEl = document.getElementById('nyEvCdText');
    if (nyEl && nyEv) nyEl.textContent = getPhaseInfo(nyEv).shortTimer;
  }

  async function init() {
    try {
      const evRes = await fetch('../data/events.json?v=' + ASSET_VERSION, { cache: 'no-store' });
      if (evRes.ok) {
        const list = await evRes.json();
        if (Array.isArray(list) && list.length) catalog = list;
      }
    } catch (_) {}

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
