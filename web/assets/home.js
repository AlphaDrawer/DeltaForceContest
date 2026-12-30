/* ==========================================================================
   Delta Force Society, HKU — Homepage Interactive Controller
   1. Choreographed Hero staggered entrance activation (body.hero-ready)
   2. Scroll-scrubbed 4-chapter choreography (stop = freeze, reverse = reverse)
   3. Smooth chapter ruler navigation (cancels immediately on user input)
   4. Live scores.json hydration for Chapter 01 pill & Chapter 02 telemetry
   5. Shared 3D Membercard physics + lazy Three.js PBR spot-emboss upgrade
   ========================================================================== */
(function () {
  'use strict';

  const site = window.DFS_SITE;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tracks = Array.from(document.querySelectorAll('.chapter-track'));
  const rulerBtns = Array.from(document.querySelectorAll('.ruler-btn'));
  const h02Cards = Array.from(document.querySelectorAll('.h02-nav-card'));
  const rootEl = document.documentElement;

  // Trigger staggered Hero entrance sequence immediately on load
  if (!reducedMotion) {
    requestAnimationFrame(function () {
      document.body.classList.add('hero-ready');
    });
  }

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
      h02Cards.forEach(function (c) { c.classList.add('is-lit'); });
      let best = 0;
      let bestDist = Infinity;
      tracks.forEach(function (t, idx) {
        const dist = Math.abs(t.getBoundingClientRect().top - navH);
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
          enter = p;
        } else if (rect.top > navH) {
          enter = -clamp((rect.top - navH) / stageH, 0, 1);
        } else if (rect.bottom < vh) {
          enter = clamp((vh - rect.bottom) / stageH, 0, 1);
        } else {
          enter = 0;
        }

        const inView = rect.top <= navH + stageH * 0.45 && rect.bottom >= navH + stageH * 0.45;
        if (inView) {
          bestIdx = idx;
          bestScore = 0;
        } else if (bestScore > 0) {
          const dist = Math.abs((rect.top + rect.height / 2) - (navH + stageH / 2));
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

      if (idx === 1) {
        const litThreshold = stickyMode ? [0.04, 0.24, 0.44] : [0.22, 0.36, 0.5];
        h02Cards.forEach(function (card, cIdx) {
          card.classList.toggle('is-lit', p >= litThreshold[cIdx]);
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
    if (targetId === 'ch-04') ensureThreeCardLoaded();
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

  /* ================= Live Event Status Hydration (Ch01 pill + Ch03 cards) ================= */
  const APEX_WINDOW = {
    start: '2026-12-18T12:00:00+08:00',
    end: '2026-12-29T02:00:00+08:00'
  };
  const NY_WINDOW = {
    start: '2026-12-29T12:00:00+08:00',
    end: '2027-01-02T20:00:00+08:00'
  };

  function updateEventStatusUI() {
    const apexCd = site.computeCountdownState(APEX_WINDOW.start, APEX_WINDOW.end);
    const nyCd = site.computeCountdownState(NY_WINDOW.start, NY_WINDOW.end);

    const h01Pill = document.getElementById('h01LivePill');
    const h01Text = document.getElementById('h01LiveText');
    if (h01Pill && h01Text) {
      if (nyCd.phase !== 'ended') {
        h01Pill.classList.remove('is-ended');
        h01Pill.href = 'events/newyear-2027/';
        h01Text.textContent = nyCd.phase === 'upcoming' ? '过三爆四 · 跨年挑战即将开启 →' : '过三爆四 · 跨年挑战进行中 →';
      } else if (apexCd.phase !== 'ended') {
        h01Pill.classList.remove('is-ended');
        h01Pill.href = 'events/apex-s12/';
        h01Text.textContent = 'S12 纵横巅峰赛进行中 →';
      } else {
        h01Pill.classList.add('is-ended');
        h01Pill.href = 'events/';
        h01Text.textContent = '查看社团活动 →';
      }
    }

    const nyCard = document.getElementById('h03NyCard');
    const nyState = document.getElementById('h03NyState');
    const nyStateText = document.getElementById('h03NyStateText');
    const nyCdEl = document.getElementById('h03NyCd');
    if (nyState && nyStateText) {
      const ended = nyCd.phase === 'ended';
      nyState.classList.toggle('is-ended', ended);
      if (nyCard) nyCard.classList.toggle('is-ended-card', ended);
      nyStateText.textContent = ended ? '已结束' : (nyCd.phase === 'upcoming' ? '即将开启' : '进行中');
    }
    if (nyCdEl) {
      nyCdEl.textContent = nyCd.phase === 'ended'
        ? '12.29 – 01.02 · 已结束'
        : (nyCd.phase === 'upcoming' ? '距开启 ' : '剩 ') + nyCd.timerText;
    }

    const apexCard = document.getElementById('h03ApexCard');
    const apexState = document.getElementById('h03ApexState');
    const apexStateText = document.getElementById('h03ApexStateText');
    const apexCta = document.getElementById('h03ApexCta');
    if (apexState && apexStateText) {
      const ended = apexCd.phase === 'ended';
      apexState.classList.toggle('is-ended', ended);
      if (apexCard) apexCard.classList.toggle('is-ended-card', ended);
      apexStateText.textContent = ended ? '已结束' : '进行中';
      if (apexCta) apexCta.textContent = ended ? '查看终榜 →' : '进入赛事 →';
    }
  }

  /* ================= Chapter 04: Shared 3D Physics + Lazy Three.js PBR Emboss ================= */
  const cardStage = document.getElementById('card3dStage');
  const cardCanvas = document.getElementById('cardWebglCanvas');
  const cardRig = document.getElementById('card3dRig');
  const cardShadow = document.getElementById('card3dShadow');
  const sheenFront = document.getElementById('sheenFront');
  const sheenBack = document.getElementById('sheenBack');
  const sideBadge = document.getElementById('cardSideBadge');
  const btnFront = document.getElementById('btnCardFront');
  const btnBack = document.getElementById('btnCardBack');
  const btnSweep = document.getElementById('btnCardSweep');
  const ch03El = document.getElementById('ch-03');
  const ch04El = document.getElementById('ch-04');

  const cardState = {
    rotX: 9,
    rotY: -19,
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

  window.__DFS_CARD_ENGINE = 'css3d';
  window.__DFS_CARD = cardState;
  window.__DFS_CARD_CTRL = null;

  let threeLoadStarted = false;

  function ensureThreeCardLoaded() {
    if (threeLoadStarted || !cardStage || !cardCanvas) return;
    threeLoadStarted = true;
    import('./card3d.js?v=20261230a')
      .then(function (mod) {
        return mod.mountEmbossCard3D({
          stage: cardStage,
          canvas: cardCanvas,
          cardState: cardState,
          getScrollTilt: getChapter04ScrollTilt,
          reducedMotion: reducedMotion,
          basePath: site.base
        });
      })
      .then(function (ctrl) {
        if (ctrl) {
          window.__DFS_CARD_ENGINE = 'webgl';
          window.__DFS_CARD_CTRL = ctrl;
          if (btnSweep) {
            const on = ctrl.getAutoSweep();
            btnSweep.textContent = on ? '光扫 ON' : '光扫 OFF';
            btnSweep.setAttribute('aria-pressed', on ? 'true' : 'false');
            btnSweep.classList.toggle('is-sweep-on', on);
          }
        }
      })
      .catch(function () {
        // Keep CSS3D fallback seamlessly active
        window.__DFS_CARD_ENGINE = 'css3d';
      });
  }

  function getChapter04ScrollTilt() {
    if (reducedMotion || !ch04El || cardState.dragging || cardState.targetY !== null) return 0;
    const enter = parseFloat(getComputedStyle(ch04El).getPropertyValue('--enter')) || 0;
    return enter * -10;
  }

  function applyCardTransform() {
    const scrollBiasY = window.__dfsCardScrollTilt || 0;
    const rx = cardState.rotX;
    const ry = cardState.rotY + scrollBiasY;

    // CSS3D fallback rig transform (hidden smoothly once WebGL is active)
    if (cardRig && window.__DFS_CARD_ENGINE !== 'webgl') {
      cardRig.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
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
    }

    if (cardShadow) {
      const cosY = Math.cos(ry * Math.PI / 180);
      const sx = clamp(Math.abs(cosY), 0.25, 1);
      const tx = -Math.sin(ry * Math.PI / 180) * 18;
      cardShadow.style.transform = 'translateX(' + tx.toFixed(1) + 'px) scaleX(' + sx.toFixed(3) + ')';
    }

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

        if (Math.abs(cardState.velX) < 0.08) {
          cardState.rotX += (7 - cardState.rotX) * 0.015;
        }
      }
    }

    applyCardTransform();
    requestAnimationFrame(animateCard);
  }

  if (cardStage) {
    cardStage.addEventListener('pointerdown', function (e) {
      ensureThreeCardLoaded();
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
      cardState.velY = clamp(cardState.velY, -12, 12);
      cardState.velX = clamp(cardState.velX, -6, 6);
    }

    cardStage.addEventListener('pointerup', endDrag);
    cardStage.addEventListener('pointercancel', endDrag);

    cardStage.addEventListener('dblclick', function () {
      const facingFront = Math.cos(cardState.rotY * Math.PI / 180) >= 0;
      const baseTurn = Math.round(cardState.rotY / 360) * 360;
      cardState.velX = 0;
      cardState.velY = 0;
      cardState.targetX = 7;
      cardState.targetY = facingFront ? (baseTurn + 180) : baseTurn;
    });

    if (btnFront) {
      btnFront.addEventListener('click', function () {
        ensureThreeCardLoaded();
        const baseTurn = Math.round(cardState.rotY / 360) * 360;
        cardState.velX = 0;
        cardState.velY = 0;
        cardState.targetX = 8;
        cardState.targetY = baseTurn - 14;
      });
    }

    if (btnBack) {
      btnBack.addEventListener('click', function () {
        ensureThreeCardLoaded();
        const baseTurn = Math.round(cardState.rotY / 360) * 360;
        cardState.velX = 0;
        cardState.velY = 0;
        cardState.targetX = 8;
        cardState.targetY = baseTurn + 166;
      });
    }

    if (btnSweep) {
      btnSweep.addEventListener('click', function () {
        ensureThreeCardLoaded();
        const ctrl = window.__DFS_CARD_CTRL;
        if (!ctrl) return;
        const next = ctrl.setAutoSweep(!ctrl.getAutoSweep());
        btnSweep.textContent = next ? '光扫 ON' : '光扫 OFF';
        btnSweep.setAttribute('aria-pressed', next ? 'true' : 'false');
        btnSweep.classList.toggle('is-sweep-on', next);
      });
    }

    // Lazy-load Three.js once user approaches Chapter 03 or 04
    if (window.IntersectionObserver) {
      const lazyIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            ensureThreeCardLoaded();
            lazyIO.disconnect();
          }
        });
      }, { rootMargin: '500px 0px' });
      if (ch03El) lazyIO.observe(ch03El);
      if (ch04El) lazyIO.observe(ch04El);
    }

    applyCardTransform();
    requestAnimationFrame(animateCard);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      resolve();
    });
  }

  document.querySelectorAll('.h04-copy-btn[data-copy]').forEach(function (btn) {
    let resetTimer = 0;
    btn.addEventListener('click', function () {
      const val = btn.getAttribute('data-copy');
      if (!val) return;
      copyText(val).then(function () {
        btn.textContent = '已复制';
        btn.classList.add('is-copied');
        clearTimeout(resetTimer);
        resetTimer = window.setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('is-copied');
        }, 1800);
      });
    });
  });

  updateScrollState();
  updateEventStatusUI();
  setInterval(updateEventStatusUI, 1000);
})();
