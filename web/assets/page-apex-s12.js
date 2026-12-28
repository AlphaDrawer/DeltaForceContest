/* ==========================================================================
   Delta Force Society, HKU — S12 Apex Tournament Page Controller
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;
  const FALLBACK_CONFIG = site.FALLBACK_CONFIG;

  const DEMO_MATCHES = [
    { platform: 'PC', time: '12-18 21:15', score: 24800000, rank: 1, tier: '巅峰绝密', kills: 9, loot: 14300000, solo: false, classified: true, players: ['港大阿哲', '外校小黑', 'HKU_Kite'] },
    { platform: 'PC', time: '12-19 20:40', score: 21500000, rank: 1, tier: '巅峰机密', kills: 11, loot: 11000000, solo: false, classified: false, players: ['HKU_Nova', '港大阿哲'] },
    { platform: 'PC', time: '12-20 15:10', score: 18600000, rank: 2, tier: '巅峰绝密', kills: 4, loot: 14900000, solo: true, classified: true, players: ['孤狼陈'] },
    { platform: 'PC', time: '12-20 22:05', score: 15200000, rank: 4, tier: '巅峰机密', kills: 5, loot: 11700000, solo: false, classified: false, players: ['StarrHall鼠王', 'Engi老六'] },
    { platform: 'MOBILE', time: '12-18 23:10', score: 19400000, rank: 1, tier: '巅峰机密', kills: 8, loot: 12400000, solo: false, classified: false, players: ['MobileKing', '港大糖糖'] },
    { platform: 'MOBILE', time: '12-19 19:30', score: 16800000, rank: 2, tier: '巅峰绝密', kills: 5, loot: 13800000, solo: true, classified: true, players: ['掌上威龙'] },
    { platform: 'MOBILE', time: '12-20 21:00', score: 12900000, rank: 4, tier: '巅峰机密', kills: 3, loot: 11400000, solo: false, classified: false, players: ['薄扶林摸金校尉'] }
  ];

  const params = new URLSearchParams(location.search);
  const state = {
    config: FALLBACK_CONFIG,
    matches: [],
    track: 'PC',
    isDemo: params.get('demo') === '1',
    isAdmin: params.get('admin') === '1'
  };

  if (state.isAdmin) document.body.classList.add('is-admin');

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion) {
    requestAnimationFrame(function () { document.body.classList.add('hero-ready'); });
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function openConfigLink(key, fallbackMsg) {
    const rawUrl = state.config.links && state.config.links[key];
    const url = rawUrl ? site.resolvePath(rawUrl) : '';
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      showToast(fallbackMsg);
    }
  }

  function toggleDemoMode() {
    state.isDemo = !state.isDemo;
    renderAll();
    showToast(state.isDemo ? '已切换至 Demo 模拟数据预览' : '已切回真实数据');
  }

  function getActiveMatches() {
    return state.isDemo ? DEMO_MATCHES : state.matches;
  }

  function switchTrack(t) {
    state.track = t;
    document.getElementById('tabPC').classList.toggle('active', t === 'PC');
    document.getElementById('tabMOBILE').classList.toggle('active', t === 'MOBILE');
    renderBoardAndAch();
  }

  function renderBoardAndAch() {
    const matches = getActiveMatches();
    const pcBoard = site.computeLeaderboard(matches, 'PC');
    const mobBoard = site.computeLeaderboard(matches, 'MOBILE');
    document.getElementById('countPC').textContent = pcBoard.length;
    document.getElementById('countMOBILE').textContent = mobBoard.length;

    const board = state.track === 'PC' ? pcBoard : mobBoard;
    const container = document.getElementById('boardContainer');

    if (!board.length) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-en">WAITING FOR FIRST DROP // 12.18 12:00 正式开榜</div>' +
          '<div class="empty-cn">暂未收录有效战绩，开赛后提交《战绩详情》展开截图即可登上实时榜单</div>' +
        '</div>';
    } else {
      const groups = site.groupByRank(board);
      const top3 = groups.slice(0, 3);
      const rest = groups.slice(3);
      let html = '<div class="top3-grid">';
      top3.forEach(function (g, idx) {
        const rClass = g.rank <= 3 ? ('rank-' + g.rank) : 'rank-3';
        const rPad = String(g.rank).padStart(2, '0');
        html +=
          '<div class="top-card ' + rClass + '" style="--stagger-i:' + idx + '">' +
            '<span class="tc-wm" aria-hidden="true">' + rPad + '</span>' +
            '<div class="tc-head">' +
              '<div class="tc-left">' +
                '<div class="tc-rank">' + rPad + '</div>' +
                '<div class="tc-meta">' +
                  g.tiers.map(function (t) { return '<span class="tag-tier">' + site.escapeHtml(t) + '</span>'; }).join('') +
                  (g.players.length > 1 ? '<span class="tag-tie">' + g.players.length + '人并列</span>' : '') +
                  '<span>' + site.escapeHtml(g.times[0]) + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="tc-score">' +
                '<div class="tc-score-num">' + site.escapeHtml(site.fmtScore(g.score)) + '</div>' +
                '<div class="tc-score-unit">' + site.escapeHtml(g.score.toLocaleString('en-US')) + ' 分</div>' +
              '</div>' +
            '</div>' +
            '<div class="tc-players">' +
              g.players.map(function (pid) { return '<span class="tc-player-chip">' + site.escapeHtml(pid) + '</span>'; }).join('') +
            '</div>' +
          '</div>';
      });
      html += '</div>';

      if (rest.length) {
        html +=
          '<div class="board-table-wrap">' +
            '<table class="board-table">' +
              '<thead><tr><th>名次</th><th>游戏 ID</th><th>最高队伍积分</th><th>段位</th><th>对局时间</th></tr></thead>' +
              '<tbody>';
        rest.forEach(function (g) {
          html +=
            '<tr>' +
              '<td class="td-rank">#' + g.rank + (g.players.length > 1 ? ' =' : '') + '</td>' +
              '<td><div class="td-players">' + g.players.map(function (pid) { return '<span class="tc-player-chip is-sm">' + site.escapeHtml(pid) + '</span>'; }).join('') + '</div></td>' +
              '<td class="td-score">' + site.escapeHtml(site.fmtScore(g.score)) + '</td>' +
              '<td>' + site.escapeHtml(g.tiers.join(' / ')) + '</td>' +
              '<td style="color:var(--warm-gray);white-space:nowrap;">' + site.escapeHtml(g.times[0]) + '</td>' +
            '</tr>';
        });
        html += '</tbody></table></div>';
      }
      container.innerHTML = html;
    }

    const achs = site.computeAchievements(matches, state.track);
    document.getElementById('achGrid').innerHTML = achs.map(function (a, idx) {
      const players = a.match ? (a.match.players || []) : [];
      const holdersHtml = players.length
        ? players.map(function (p, i) { return '<span class="ach-holder-name">' + site.escapeHtml(p) + (i < players.length - 1 ? ' /' : '') + '</span>'; }).join('')
        : '虚位以待';
      return (
        '<div class="ach-card" style="--stagger-i:' + idx + '">' +
          '<span class="ach-idx" aria-hidden="true">' + String(idx + 1).padStart(2, '0') + '</span>' +
          '<div>' +
            '<div class="ach-name">' + site.escapeHtml(a.name) + '</div>' +
            '<div class="ach-cond">' + site.escapeHtml(a.cond) + '</div>' +
          '</div>' +
          '<div>' +
            '<div class="ach-holder ' + (players.length ? '' : 'vacant') + '">' + holdersHtml + '</div>' +
            (a.val ? '<div class="ach-val">' + site.escapeHtml(a.val) + '</div>' : '') +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderAll() {
    document.body.classList.toggle('is-demo', state.isDemo);

    const rulesLink = document.getElementById('rulesPdfLink');
    if (rulesLink && state.config.links && state.config.links.rulesPdf) {
      const resolvedPdf = site.resolvePath(state.config.links.rulesPdf);
      if (resolvedPdf) rulesLink.href = resolvedPdf;
    }

    const matches = getActiveMatches();
    const allPlayers = new Set();
    matches.forEach(function (m) { (m.players || []).forEach(function (p) { allPlayers.add(p); }); });

    document.getElementById('statUpdated').textContent = state.isDemo ? 'DEMO 模拟' : (state.config.updatedAt || '待开榜');
    document.getElementById('statMatches').textContent = matches.length;
    document.getElementById('statPlayers').textContent = allPlayers.size;

    renderBoardAndAch();
  }

  function updateCountdown() {
    const cd = site.computeCountdownState(state.config.startTime, state.config.endTime);
    const dot = document.getElementById('cdDot');
    const label = document.getElementById('cdLabel');
    const timer = document.getElementById('cdTimer');

    dot.classList.toggle('ended', cd.phase === 'ended');
    label.textContent = cd.label;
    timer.textContent = cd.timerText;
  }

  function buildBroadcastText() {
    const matches = getActiveMatches();
    const pc = site.computeLeaderboard(matches, 'PC');
    const mob = site.computeLeaderboard(matches, 'MOBILE');
    const fmtTop = function (arr) {
      return arr.length
        ? arr.filter(function (x) { return x.rank === 1; }).map(function (x) { return x.id; }).join(' / ') + '（' + site.fmtScore(arr[0].score) + '）'
        : '暂无人上榜';
    };
    const fmtAch = function (platform) {
      return site.computeAchievements(matches, platform)
        .filter(function (a) { return !!a.match; })
        .map(function (a) { return '  · ' + a.name + '：' + a.match.players.join('/') + '（' + a.val + '）'; })
        .join('\n') || '  · 虚位以待';
    };

    const cleanUrl = location.href.split('?')[0];
    return '【HKU 纵横巅峰赛 · 实时战报】\n\n🔥 PC 端暂列榜首：' + fmtTop(pc) +
      '\n📱 移动端暂列榜首：' + fmtTop(mob) +
      '\n\n🏅 PC 端五大成就擂主：\n' + fmtAch('PC') +
      '\n\n🏅 移动端五大成就擂主：\n' + fmtAch('MOBILE') +
      '\n\n📊 查看完整实时榜单 & 报名入口：' + cleanUrl;
  }

  window.__buildBroadcastText = buildBroadcastText;

  function copyBroadcast() {
    const text = buildBroadcastText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('已复制今日群播报文稿，可直接粘贴发群！');
      }).catch(function () {
        prompt('请手动复制以下群播报：', text);
      });
    } else {
      prompt('请手动复制以下群播报：', text);
    }
  }

  function bindEvents() {
    var btnCopy = document.getElementById('btnCopyBroadcast');
    if (btnCopy) btnCopy.addEventListener('click', copyBroadcast);

    var btnDemo = document.getElementById('btnToggleDemo');
    if (btnDemo) btnDemo.addEventListener('click', toggleDemoMode);

    var btnHeroScore = document.getElementById('btnHeroScoreSubmit');
    if (btnHeroScore) {
      btnHeroScore.addEventListener('click', function () {
        openConfigLink('scoreSubmit', '成绩提交表将在开赛后群内公布，暂可前往活动群查看');
      });
    }

    var tabPC = document.getElementById('tabPC');
    if (tabPC) tabPC.addEventListener('click', function () { switchTrack('PC'); });

    var tabMob = document.getElementById('tabMOBILE');
    if (tabMob) tabMob.addEventListener('click', function () { switchTrack('MOBILE'); });

    document.querySelectorAll('[data-config-link]').forEach(function (el) {
      function activate() {
        openConfigLink(el.getAttribute('data-config-link'), el.getAttribute('data-fallback-msg') || '');
      }
      el.addEventListener('click', activate);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  async function init() {
    bindEvents();
    try {
      const res = await fetch('../../data/scores.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.config) state.config = Object.assign({}, FALLBACK_CONFIG, json.config);
        if (Array.isArray(json.matches)) state.matches = json.matches;
      }
    } catch (e) {
      // file:// 直接打开时静默降级
    }
    renderAll();
    updateCountdown();
    setInterval(updateCountdown, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
