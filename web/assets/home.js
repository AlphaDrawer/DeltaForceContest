/* ==========================================================================
   Delta Force Society, HKU — Homepage Interactive Controller
   1. Scroll-scrubbed 4-chapter choreography (stop = freeze, reverse = reverse)
   2. Smooth chapter ruler navigation (cancels immediately on user input)
   3. Live scores.json hydration for Chapter 02
   4. Zero-dependency 3D V11 Membercard drag/touch physics & lighting sheen
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tracks = Array.from(document.querySelectorAll('.chapter-track'));
  const rulerBtns = Array.from(document.querySelectorAll('.ruler-btn'));
  const h03Rows = Array.from(document.querySelectorAll('.h03-row'));
  const rootEl = document.documentElement;

  let activeChapterIdx = 0;
  let rafScrollQueued = false;
  let glideRaf = 0;

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function isDesktopSticky() {
    return !reducedMotion && window.innerWidth >= 960 && window.innerHeight >= 680;
  }

  function getNavOffset() {
    const cssVal = parseFloat(getComputedStyle(rootEl).getPropertyValue('--nav-h'));
    return isNaN(cssVal) ? 60 : cssVal;
  }

  function setActiveRuler(idx) {
    if (idx === activeChapterIdx && rulerBtns[idx] && rulerBtns[idx].classList.contains('is-active')) {
      return;
    }
    activeChapterIdx = idx;
    rulerBtns.forEach(function (btn, i) {
      btn.classList.toggle('is-active', i === idx);
    });
  }

  function updateScrollState() {
    rafScrollQueued = false;
    const navH = getNavOffset();
    const vh = window.innerHeight;
    const stageH = Math.max(1, vh - navH);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const globalP = clamp(scrollY / maxScroll, 0, 1);

    rootEl.style.setProperty('--scroll-progress', globalP.toFixed(4));

    if (reducedMotion) {
      tracks.forEach(function (t) {
        t.style.setProperty('--p', '0');
        t.style.setProperty('--enter', '0');
      });
      h03Rows.forEach(function (r) { r.classList.add('is-lit'); });
      let best = 0;
      let bestDist = Infinity;
      tracks.forEach(function (t, idx) {
        const rect = t.getBoundingClientRect();
        const dist = Math.abs(rect.top - navH);
        if (dist < bestDist) {
          bestDist = dist;
          best = idx;
        }
      });
      setActiveRuler(best);
      return;
    }

    const stickyMode = isDesktopSticky();
    let bestIdx = 0;
    let bestScore = Infinity;

    tracks.forEach(function (track, idx) {
      const rect = track.getBoundingClientRect();
      let p = 0;
      let enter = 0;

      if (stickyMode) {
        const travel = Math.max(1, rect.height - stageH);
        p = clamp((navH - rect.top) / travel, 0, 1);
        if (idx === 0) {
          // Chapter 01 starts fully locked at scrollY=0 (enter=0) and exits as user scrolls down
          enter = p;
        } else if (rect.top > navH) {
          enter = -clamp((rect.top - navH) / stageH, 0, 1);
        } else if (rect.bottom < vh) {
          enter = clamp((vh - rect.bottom) / stageH, 0, 1);
        } else {
          enter = 0;
        }

        const centerY = rect.top + rect.height / 2;
        const viewCenter = navH + stageH / 2;
        // Pick active chapter when sticky occupies viewport
        const inView = rect.top <= navH + stageH * 0.45 && rect.bottom >= navH + stageH * 0.45;
        if (inView) {
          bestIdx = idx;
          bestScore = 0;
        } else if (bestScore > 0) {
          const dist = Math.abs(centerY - viewCenter);
          if (dist < bestScore) {
            bestScore = dist;
            bestIdx = idx;
          }
        }
      } else {
        const total = Math.max(1, rect.height + stageH);
        p = clamp((vh - rect.top) / total, 0, 1);
        const midDelta = (rect.top + rect.height / 2) - (navH + stageH / 2);
        enter = clamp(midDelta / stageH, -1, 1);
        const dist = Math.abs(midDelta);
        if (dist < bestScore) {
          bestScore = dist;
          bestIdx = idx;
        }
      }

      track.style.setProperty('--p', p.toFixed(4));
      track.style.setProperty('--enter', enter.toFixed(4));

      // Progressive hairline highlight inside Chapter 03
      if (idx === 2) {
        const litThreshold = stickyMode ? [0.05, 0.3, 0.55] : [0.22, 0.38, 0.54];
        h03Rows.forEach(function (row, rIdx) {
          row.classList.toggle('is-lit', p >= litThreshold[rIdx]);
        });
      }
    });

    setActiveRuler(bestIdx);
    window.__dfsCardScrollTilt = getChapter04ScrollTilt();
  }

  function scheduleScrollUpdate() {
    if (rafScrollQueued) return;
    rafScrollQueued = true;
    requestAnimationFrame(updateScrollState);
  }

  function getChapterTargetScroll(targetEl) {
    const navH = getNavOffset();
    const top = targetEl.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - navH;
    return Math.max(0, Math.round(top));
  }

  function cancelGlide() {
    if (glideRaf) {
      cancelAnimationFrame(glideRaf);
      glideRaf = 0;
    }
  }

  function glideToChapter(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    cancelGlide();

    const dest = getChapterTargetScroll(el);
    if (reducedMotion) {
      window.scrollTo(0, dest);
      return;
    }

    const startY = window.scrollY || window.pageYOffset || 0;
    const dist = dest - startY;
    if (Math.abs(dist) < 4) return;

    const duration = Math.min(820, Math.max(460, Math.abs(dist) * 0.32));
    const t0 = performance.now();

    function step(now) {
      const t = clamp((now - t0) / duration, 0, 1);
      // Smooth cubic ease-out passing visibly through intermediate scrubbed frames
      const eased = 1 - Math.pow(1 - t, 3);
      window.scrollTo(0, startY + dist * eased);
      if (t < 1) {
        glideRaf = requestAnimationFrame(step);
      } else {
        glideRaf = 0;
      }
    }

    glideRaf = requestAnimationFrame(step);
  }

  rulerBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      glideToChapter(btn.dataset.target);
    });
  });

  document.querySelectorAll('[data-jump]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      glideToChapter(btn.dataset.jump);
    });
  });

  window.addEventListener('wheel', cancelGlide, { passive: true });
  window.addEventListener('touchstart', cancelGlide, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', 'Home', 'End'].indexOf(e.code) !== -1) {
      cancelGlide();
    }
  }, { passive: true });

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', scheduleScrollUpdate, { passive: true });

  /* ================= Chapter 02: Live scores.json Hydration ================= */
  const ch2State = {
    config: site.FALLBACK_CONFIG,
    matches: []
  };

  function updateCh2Countdown() {
    const cd = site.computeCountdownState(ch2State.config.startTime, ch2State.config.endTime);
    const badge = document.getElementById('h02Badge');
    const badgeText = document.getElementById('h02BadgeText');
    const label = document.getElementById('h02CdLabel');
    const timer = document.getElementById('h02CdTimer');
    const title = document.getElementById('h02Title');
    const desc = document.getElementById('h02Desc');

    if (badge) badge.classList.toggle('is-ended', cd.phase === 'ended');
    if (badgeText) badgeText.textContent = cd.badge;
    if (label) label.textContent = cd.label;
    if (timer) timer.textContent = cd.timerText;

    if (cd.phase === 'ended' && title && desc) {
      title.textContent = 'S12 纵横巅峰赛 · 已归档';
      desc.textContent = '当期赛事已圆满截榜，可点击进入赛规页查阅最终双端榜单与五大成就得主，或加入社团社群。';
    }
  }

  function renderLeaderPanel(prefix, board, platformLabel) {
    const tierEl = document.getElementById(prefix + 'Tier');
    const scoreEl = document.getElementById(prefix + 'Score');
    const chipsEl = document.getElementById(prefix + 'Chips');
    const subEl = document.getElementById(prefix + 'Sub');

    if (!board.length) {
      if (tierEl) tierEl.textContent = 'WAITING';
      if (scoreEl) scoreEl.textContent = '--';
      if (chipsEl) chipsEl.innerHTML = '<span class="h02-chip">暂无已核验战绩</span>';
      if (subEl) subEl.textContent = platformLabel + '赛道虚位以待';
      return;
    }

    const groups = site.groupByRank(board);
    const top = groups[0];
    if (tierEl) tierEl.textContent = top.tiers.join(' / ');
    if (scoreEl) scoreEl.textContent = site.fmtScore(top.score);
    if (chipsEl) {
      chipsEl.innerHTML = top.players.map(function (pid) {
        return '<span class="h02-chip">' + site.escapeHtml(pid) + '</span>';
      }).join('');
    }
    if (subEl) {
      if (groups.length > 1) {
        const second = groups[1];
        subEl.textContent = '亚军 #02：' + second.players.join(' / ') + '（' + site.fmtScore(second.score) + '）';
      } else {
        subEl.textContent = '当前共 ' + board.length + ' 位选手上榜 · 更新时间 ' + (top.times[0] || '--');
      }
    }
  }

  function renderCh2Data() {
    const matches = ch2State.matches;
    const allPlayers = new Set();
    matches.forEach(function (m) {
      (m.players || []).forEach(function (p) { allPlayers.add(p); });
    });

    const elMatches = document.getElementById('h02Matches');
    const elPlayers = document.getElementById('h02Players');
    const elUpdated = document.getElementById('h02Updated');
    const elAch = document.getElementById('h02AchSummary');

    if (elMatches) elMatches.textContent = String(matches.length);
    if (elPlayers) elPlayers.textContent = String(allPlayers.size);
    if (elUpdated) elUpdated.textContent = ch2State.config.updatedAt || '待开榜';

    const pcBoard = site.computeLeaderboard(matches, 'PC');
    const mobBoard = site.computeLeaderboard(matches, 'MOBILE');
    const pcAch = site.computeAchievements(matches, 'PC').filter(function (a) { return !!a.match; }).length;
    const mobAch = site.computeAchievements(matches, 'MOBILE').filter(function (a) { return !!a.match; }).length;

    if (elAch) elAch.textContent = 'ACHIEVEMENTS // PC ' + pcAch + '/5 · MOBILE ' + mobAch + '/5';

    renderLeaderPanel('h02Pc', pcBoard, 'PC');
    renderLeaderPanel('h02Mob', mobBoard, '移动端');
    updateCh2Countdown();
  }

  async function loadScores() {
    try {
      const res = await fetch('data/scores.json', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.config) ch2State.config = Object.assign({}, site.FALLBACK_CONFIG, json.config);
        if (Array.isArray(json.matches)) ch2State.matches = json.matches;
      }
    } catch (e) {
      // Offline file:// fallback stays clean
    }
    renderCh2Data();
  }

  /* ================= Chapter 04: Interactive 3D V11 Membercard ================= */
  const cardStage = document.getElementById('card3dStage');
  const cardRig = document.getElementById('card3dRig');
  const cardShadow = document.getElementById('card3dShadow');
  const sheenFront = document.getElementById('sheenFront');
  const sheenBack = document.getElementById('sheenBack');
  const sideBadge = document.getElementById('cardSideBadge');
  const btnFront = document.getElementById('btnCardFront');
  const btnBack = document.getElementById('btnCardBack');
  const btnReset = document.getElementById('btnCardReset');
  const ch04El = document.getElementById('ch-04');

  const cardState = {
    rotX: 8,
    rotY: -18,
    velX: 0,
    velY: 0,
    targetX: null,
    targetY: null,
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    pointerId: null
  };

  function getChapter04ScrollTilt() {
    if (reducedMotion || !ch04El || cardState.dragging || cardState.targetY !== null) return 0;
    const enter = parseFloat(getComputedStyle(ch04El).getPropertyValue('--enter')) || 0;
    return enter * -10;
  }

  function applyCardTransform() {
    if (!cardRig) return;
    const scrollBiasY = window.__dfsCardScrollTilt || 0;
    const rx = cardState.rotX;
    const ry = cardState.rotY + scrollBiasY;

    cardRig.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';

    // Dynamic shadow tracking card angle
    if (cardShadow) {
      const cosY = Math.cos(ry * Math.PI / 180);
      const sx = clamp(Math.abs(cosY), 0.25, 1);
      const tx = -Math.sin(ry * Math.PI / 180) * 18;
      cardShadow.style.transform = 'translateX(' + tx.toFixed(1) + 'px) scaleX(' + sx.toFixed(3) + ')';
    }

    // Specular sheen shifts across embossed brushed PVC surface with viewing angle
    const posX = clamp(50 + Math.sin(ry * Math.PI / 180) * 46, 0, 100);
    const posY = clamp(50 - Math.sin(rx * Math.PI / 180) * 46, 0, 100);
    const sheenOpacity = clamp(0.28 + Math.abs(Math.sin(ry * Math.PI / 180)) * 0.44, 0.24, 0.72);
    if (sheenFront) {
      sheenFront.style.backgroundPosition = posX.toFixed(1) + '% ' + posY.toFixed(1) + '%';
      sheenFront.style.opacity = sheenOpacity.toFixed(2);
    }
    if (sheenBack) {
      sheenBack.style.backgroundPosition = (100 - posX).toFixed(1) + '% ' + posY.toFixed(1) + '%';
      sheenBack.style.opacity = sheenOpacity.toFixed(2);
    }

    // Live face indicator
    const facingFront = Math.cos(ry * Math.PI / 180) >= 0;
    if (sideBadge) {
      sideBadge.textContent = facingFront ? 'FRONT · 001 / 100' : 'BACK · ALPHA SIGN';
    }
    if (btnFront) btnFront.classList.toggle('is-active', facingFront);
    if (btnBack) btnBack.classList.toggle('is-active', !facingFront);
  }

  function animateCard() {
    if (!cardState.dragging) {
      if (cardState.targetY !== null) {
        cardState.rotY += (cardState.targetY - cardState.rotY) * 0.14;
        cardState.rotX += (cardState.targetX - cardState.rotX) * 0.14;
        if (Math.abs(cardState.targetY - cardState.rotY) < 0.08 && Math.abs(cardState.targetX - cardState.rotX) < 0.08) {
          cardState.rotY = cardState.targetY;
          cardState.rotX = cardState.targetX;
          cardState.targetY = null;
          cardState.targetX = null;
        }
      } else {
        cardState.rotY += cardState.velY;
        cardState.rotX = clamp(cardState.rotX + cardState.velX, -42, 42);
        cardState.velY *= 0.93;
        cardState.velX *= 0.90;

        // Gentle spring back on pitch after momentum settles
        if (Math.abs(cardState.velX) < 0.08) {
          cardState.rotX += (6 - cardState.rotX) * 0.015;
        }
      }
    }

    applyCardTransform();
    requestAnimationFrame(animateCard);
  }

  if (cardStage && cardRig) {
    cardStage.addEventListener('pointerdown', function (e) {
      cardState.dragging = true;
      cardState.targetX = null;
      cardState.targetY = null;
      cardState.velX = 0;
      cardState.velY = 0;
      cardState.lastX = e.clientX;
      cardState.lastY = e.clientY;
      cardState.lastTime = performance.now();
      cardState.pointerId = e.pointerId;
      cardStage.classList.add('is-dragging');
      if (cardStage.setPointerCapture) {
        try { cardStage.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    cardStage.addEventListener('pointermove', function (e) {
      if (!cardState.dragging || e.pointerId !== cardState.pointerId) return;
      const now = performance.now();
      const dx = e.clientX - cardState.lastX;
      const dy = e.clientY - cardState.lastY;
      const dt = Math.max(8, now - cardState.lastTime);

      cardState.rotY += dx * 0.55;
      cardState.rotX = clamp(cardState.rotX - dy * 0.42, -42, 42);
      cardState.velY = (dx * 0.55) * (16 / dt);
      cardState.velX = (-dy * 0.42) * (16 / dt);

      cardState.lastX = e.clientX;
      cardState.lastY = e.clientY;
      cardState.lastTime = now;
    });

    function endDrag(e) {
      if (!cardState.dragging) return;
      if (e && cardState.pointerId !== null && e.pointerId !== cardState.pointerId) return;
      cardState.dragging = false;
      cardState.pointerId = null;
      cardStage.classList.remove('is-dragging');
      // Clamp release inertia so flick feels natural, never erratic
      cardState.velY = clamp(cardState.velY, -12, 12);
      cardState.velX = clamp(cardState.velX, -6, 6);
    }

    cardStage.addEventListener('pointerup', endDrag);
    cardStage.addEventListener('pointercancel', endDrag);

    // Double click flips cleanly between front and back
    cardStage.addEventListener('dblclick', function () {
      const facingFront = Math.cos(cardState.rotY * Math.PI / 180) >= 0;
      const baseTurn = Math.round(cardState.rotY / 360) * 360;
      cardState.velX = 0;
      cardState.velY = 0;
      cardState.targetX = 6;
      cardState.targetY = facingFront ? (baseTurn + 180) : baseTurn;
    });

    if (btnFront) {
      btnFront.addEventListener('click', function () {
        const baseTurn = Math.round(cardState.rotY / 360) * 360;
        cardState.velX = 0;
        cardState.velY = 0;
        cardState.targetX = 6;
        cardState.targetY = baseTurn;
      });
    }

    if (btnBack) {
      btnBack.addEventListener('click', function () {
        const baseTurn = Math.round(cardState.rotY / 360) * 360;
        cardState.velX = 0;
        cardState.velY = 0;
        cardState.targetX = 6;
        cardState.targetY = baseTurn + 180;
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', function () {
        cardState.velX = 0;
        cardState.velY = 0;
        cardState.targetX = 8;
        cardState.targetY = -18;
      });
    }

    // Expose safe programmatic hook for automated inspection if needed
    window.__DFS_CARD = cardState;

    applyCardTransform();
    requestAnimationFrame(animateCard);
  }

  // Initial synchronous frame so Chapter 01 renders cleanly at scrollY=0
  updateScrollState();
  loadScores();
  setInterval(updateCh2Countdown, 1000);
})();
