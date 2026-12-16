/* ==========================================================================
   CSP650 Progress Deck Engine
   - Full-viewport responsive navigation + keyboard/touch swipe + URL hash sync
   - Tabular count-up numbers on slide entry
   - 15:00 countdown timer, Speaker Notes [S], Fullscreen [F], Lightbox zoom
   - Interactive Prototype Evolution tab switcher
   ========================================================================== */

(function () {
  const allSlides = Array.from(document.querySelectorAll('.slide'));
  const viewport = document.getElementById('viewport');
  const progressFill = document.getElementById('progressFill');
  const slideCounter = document.getElementById('slideCounter');
  const sectionPill = document.getElementById('sectionPill');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const railPrevBtn = document.getElementById('railPrevBtn');
  const railNextBtn = document.getElementById('railNextBtn');
  const railCounter = document.getElementById('railCounter');
  const mobileFabCounter = document.getElementById('mobileFabCounter');

  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarClose = document.getElementById('sidebarClose');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const slideNavList = document.getElementById('slideNavList');
  const sidebarListLabel = document.getElementById('sidebarListLabel');
  const appendixToggleBtn = document.getElementById('appendixToggleBtn');

  const notesBtn = document.getElementById('notesBtn');
  const notesDrawer = document.getElementById('notesDrawer');
  const notesClose = document.getElementById('notesClose');
  const notesTitle = document.getElementById('notesTitle');
  const notesBody = document.getElementById('notesBody');

  const timerBtn = document.getElementById('timerBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const exportPdfBtn = document.getElementById('exportPdfBtn');

  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxClose');

  let showAppendix = false;
  let currentIndex = 0;

  function getActiveSlides() {
    return showAppendix
      ? allSlides
      : allSlides.filter((s) => s.dataset.appendix !== 'true');
  }

  /* ── 1. Count-Up Animation for Numeric Metrics ──────────────────────── */
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animateCounters(slideEl) {
    const counters = slideEl.querySelectorAll('[data-count]');
    counters.forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      const useComma = el.dataset.comma === 'true';

      const format = (v) => {
        const fixed = v.toFixed(decimals);
        if (!useComma) return `${prefix}${fixed}${suffix}`;
        const parts = fixed.split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return `${prefix}${parts.join('.')}${suffix}`;
      };

      if (prefersReduced) {
        el.textContent = format(target);
        return;
      }

      const start = performance.now();
      const duration = 680;
      const easeOutExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

      function step(now) {
        const elapsed = Math.min(1, (now - start) / duration);
        const val = target * easeOutExpo(elapsed);
        el.textContent = format(val);
        if (elapsed < 1) requestAnimationFrame(step);
        else el.textContent = format(target);
      }

      requestAnimationFrame(step);
    });
  }

  /* ── 1b. Collapsible Sidebar & Slide Index ──────────────────────────── */
  function toggleSidebar(force) {
    const willOpen = typeof force === 'boolean' ? force : !document.body.classList.contains('sidebar-open');
    document.body.classList.toggle('sidebar-open', willOpen);
    sidebarToggle?.setAttribute('aria-expanded', String(willOpen));
    mobileMenuBtn?.setAttribute('aria-expanded', String(willOpen));
  }

  sidebarToggle?.addEventListener('click', () => toggleSidebar());
  sidebarClose?.addEventListener('click', () => toggleSidebar(false));
  sidebarBackdrop?.addEventListener('click', () => toggleSidebar(false));
  mobileMenuBtn?.addEventListener('click', () => toggleSidebar());

  let dividerInserted = false;
  const navButtons = allSlides.map((s, idx) => {
    const isAppendix = s.dataset.appendix === 'true';
    if (isAppendix && !dividerInserted) {
      dividerInserted = true;
      const divider = document.createElement('div');
      divider.className = 'slide-nav-divider';
      divider.textContent = 'Q&A Appendix (Hidden in Main Flow)';
      slideNavList?.appendChild(divider);
    }

    const raw = s.dataset.section || `Slide ${idx + 1}`;
    const parts = raw.split('·');
    const num = isAppendix ? parts[0].trim() : String(idx + 1).padStart(2, '0');
    const label = parts.length > 1 ? parts.slice(1).join('·').trim() : raw;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `slide-nav-item${isAppendix ? ' is-appendix' : ''}`;
    btn.innerHTML = `<span class="slide-nav-num">${num}</span><span class="slide-nav-name"></span>`;
    btn.querySelector('.slide-nav-name').textContent = label;
    btn.addEventListener('click', () => {
      if (isAppendix && !showAppendix) setAppendixVisibility(true, false);
      goTo(idx);
      toggleSidebar(false);
    });
    slideNavList?.appendChild(btn);
    return btn;
  });

  function setAppendixVisibility(visible, syncUi = true) {
    showAppendix = Boolean(visible);
    document.body.classList.toggle('appendix-visible', showAppendix);
    appendixToggleBtn?.setAttribute('aria-pressed', String(showAppendix));
    const activeTotal = getActiveSlides().length;
    if (sidebarListLabel) sidebarListLabel.textContent = `Slides (${activeTotal})`;

    if (!showAppendix && allSlides[currentIndex]?.dataset.appendix === 'true') {
      const mainSlides = getActiveSlides();
      if (syncUi) goTo(Math.max(0, mainSlides.length - 1));
      return;
    }

    if (syncUi) {
      slideCounter.innerHTML = `${pad2(currentIndex + 1)} <span>/ ${pad2(activeTotal)}</span>`;
      if (railCounter) railCounter.innerHTML = `${pad2(currentIndex + 1)}<span>/${pad2(activeTotal)}</span>`;
      if (mobileFabCounter) mobileFabCounter.textContent = `${pad2(currentIndex + 1)} / ${pad2(activeTotal)}`;
      progressFill.style.width = `${(((currentIndex + 1) / activeTotal) * 100).toFixed(2)}%`;
      prevBtn.disabled = currentIndex === 0;
      nextBtn.disabled = currentIndex >= activeTotal - 1;
      if (railPrevBtn) railPrevBtn.disabled = currentIndex === 0;
      if (railNextBtn) railNextBtn.disabled = currentIndex >= activeTotal - 1;
    }
  }

  appendixToggleBtn?.addEventListener('click', () => {
    setAppendixVisibility(!showAppendix);
  });

  /* ── 2. Slide Navigation with Directional Morph ─────────────────────── */
  const pad2 = (n) => String(n).padStart(2, '0');

  function updateNotes(slideEl, idx) {
    const label = slideEl.dataset.section || `Slide ${idx + 1}`;
    const note = slideEl.dataset.notes || 'No speaker notes for this slide.';
    notesTitle.textContent = `Speaker Notes · ${pad2(idx + 1)} / ${label}`;
    notesBody.textContent = note;
  }

  function goTo(targetIdx, pushHash = true) {
    const activeSlides = getActiveSlides();
    const total = activeSlides.length;
    const nextIdx = Math.max(0, Math.min(total - 1, targetIdx));
    const goingBack = nextIdx < currentIndex;

    allSlides.forEach((s, i) => {
      s.classList.remove('active', 'from-left');
      if (i === nextIdx) {
        if (goingBack) {
          s.classList.add('from-left');
          void s.offsetWidth;
        }
        s.classList.add('active');
        s.classList.remove('from-left');
        s.scrollTop = 0;
        window.scrollTo(0, 0);
      } else if (i < nextIdx) {
        s.classList.add('from-left');
      }
    });

    currentIndex = nextIdx;
    const activeSlide = allSlides[currentIndex];

    slideCounter.innerHTML = `${pad2(currentIndex + 1)} <span>/ ${pad2(total)}</span>`;
    if (railCounter) railCounter.innerHTML = `${pad2(currentIndex + 1)}<span>/${pad2(total)}</span>`;
    if (mobileFabCounter) mobileFabCounter.textContent = `${pad2(currentIndex + 1)} / ${pad2(total)}`;
    sectionPill.textContent = activeSlide.dataset.section || '';
    progressFill.style.width = `${(((currentIndex + 1) / total) * 100).toFixed(2)}%`;

    navButtons.forEach((btn, i) => btn.classList.toggle('active', i === currentIndex));

    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex >= total - 1;
    if (railPrevBtn) railPrevBtn.disabled = currentIndex === 0;
    if (railNextBtn) railNextBtn.disabled = currentIndex >= total - 1;

    updateNotes(activeSlide, currentIndex);
    animateCounters(activeSlide);

    if (pushHash) {
      history.replaceState(null, '', `#slide-${currentIndex + 1}`);
    }
  }

  prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
  nextBtn.addEventListener('click', () => goTo(currentIndex + 1));
  railPrevBtn?.addEventListener('click', () => goTo(currentIndex - 1));
  railNextBtn?.addEventListener('click', () => goTo(currentIndex + 1));

  /* Keyboard shortcuts */
  window.addEventListener('keydown', (e) => {
    if (lightbox.classList.contains('open')) {
      if (e.key === 'Escape') closeLightbox();
      return;
    }

    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      goTo(currentIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      goTo(currentIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goTo(getActiveSlides().length - 1);
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      toggleNotes();
    } else if (e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setAppendixVisibility(!showAppendix);
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      toggleSidebar();
    } else if (e.key === 'Escape') {
      if (document.body.classList.contains('sidebar-open')) toggleSidebar(false);
      else if (notesDrawer.classList.contains('open')) toggleNotes(false);
    }
  });

  /* Touch swipe navigation (ignores horizontal table scrolls) */
  let touchX = null;
  let touchY = null;
  let insideScrollTable = false;

  viewport.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
      insideScrollTable = Boolean(e.target.closest('.table-scroll'));
    }
  }, { passive: true });

  viewport.addEventListener('touchend', (e) => {
    if (touchX === null || insideScrollTable) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    touchY = null;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goTo(currentIndex + 1);
      else goTo(currentIndex - 1);
    }
  }, { passive: true });

  /* ── 3. Speaker Notes Drawer ────────────────────────────────────────── */
  function toggleNotes(force) {
    const willOpen = typeof force === 'boolean' ? force : !notesDrawer.classList.contains('open');
    notesDrawer.classList.toggle('open', willOpen);
    notesBtn.setAttribute('aria-expanded', String(willOpen));
  }

  notesBtn.addEventListener('click', () => toggleNotes());
  notesClose.addEventListener('click', () => toggleNotes(false));

  /* ── 4. 15-Minute Countdown Timer ───────────────────────────────────── */
  const TOTAL_SECS = 15 * 60;
  let remaining = TOTAL_SECS;
  let timerId = null;

  function renderTimer() {
    const neg = remaining < 0;
    const abs = Math.abs(remaining);
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    timerBtn.textContent = `${neg ? '-' : ''}${pad2(m)}:${pad2(s)}`;
    timerBtn.classList.toggle('timer-warn', remaining <= 180 && remaining > 0);
    timerBtn.classList.toggle('timer-over', remaining <= 0);
  }

  timerBtn.addEventListener('click', () => {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
      timerBtn.classList.remove('is-active');
    } else {
      timerBtn.classList.add('is-active');
      timerId = setInterval(() => {
        remaining -= 1;
        renderTimer();
      }, 1000);
    }
  });

  timerBtn.addEventListener('dblclick', () => {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    remaining = TOTAL_SECS;
    timerBtn.classList.remove('is-active', 'timer-warn', 'timer-over');
    renderTimer();
  });

  renderTimer();

  /* ── 5. Fullscreen & Export PDF ─────────────────────────────────────── */
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  fullscreenBtn.addEventListener('click', toggleFullscreen);
  exportPdfBtn.addEventListener('click', () => {
    toggleSidebar(false);
    toggleNotes(false);
    setTimeout(() => window.print(), 80);
  });

  /* ── 6. Lightbox Zoom + Zero-Flash Preloader ────────────────────────── */
  const preloadedUrls = new Set();

  function preloadZoomAssets() {
    document.querySelectorAll('[data-zoom-src]').forEach((el) => {
      const url = el.dataset.zoomSrc;
      if (url && !preloadedUrls.has(url)) {
        preloadedUrls.add(url);
        const img = new Image();
        img.src = url;
      }
    });
  }

  let activeLightboxToken = 0;

  function openLightbox(src, caption) {
    const token = ++activeLightboxToken;
    lightboxImg.classList.remove('loaded');
    lightboxImg.removeAttribute('src');
    lightboxImg.alt = caption || 'Zoomed visual';
    lightboxCaption.textContent = caption || '';
    lightbox.classList.add('open');

    const loader = new Image();
    loader.onload = () => {
      if (token !== activeLightboxToken) return;
      lightboxImg.src = src;
      requestAnimationFrame(() => lightboxImg.classList.add('loaded'));
    };
    loader.onerror = () => {
      if (token !== activeLightboxToken) return;
      lightboxImg.src = src;
      lightboxImg.classList.add('loaded');
    };
    loader.src = src;
  }

  function closeLightbox() {
    activeLightboxToken++;
    lightbox.classList.remove('open');
    lightboxImg.classList.remove('loaded');
  }

  document.querySelectorAll('[data-zoom-src]').forEach((el) => {
    el.addEventListener('click', () => {
      openLightbox(el.dataset.zoomSrc, el.dataset.zoomCaption || '');
    });
  });

  window.addEventListener('load', preloadZoomAssets);

  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  /* ── 7. Interactive Prototype Tab Switcher ──────────────────────────── */
  const protoTabs = Array.from(document.querySelectorAll('.proto-tab'));
  const protoStage = document.getElementById('protoStage');
  const protoImg = document.getElementById('protoImg');
  const protoDesc = document.getElementById('protoDesc');

  protoTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (tab.classList.contains('active')) return;
      protoTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      const nextSrc = tab.dataset.src;
      const nextCaption = tab.dataset.caption;

      protoStage.classList.add('switching');
      setTimeout(() => {
        protoImg.src = nextSrc;
        protoImg.alt = nextCaption;
        protoDesc.textContent = nextCaption;
        protoStage.dataset.zoomSrc = nextSrc;
        protoStage.dataset.zoomCaption = nextCaption;
        protoStage.classList.remove('switching');
      }, 150);
    });
  });

  /* ── 8. Initial Route Load & Browser Back/Forward (#slide-N) ────────── */
  function syncFromHash() {
    const hashMatch = window.location.hash.match(/^#slide-(\d+)$/);
    const idx = hashMatch ? parseInt(hashMatch[1], 10) - 1 : 0;
    if (allSlides[idx]?.dataset.appendix === 'true') {
      setAppendixVisibility(true, false);
    }
    goTo(idx, false);
  }

  window.addEventListener('hashchange', syncFromHash);
  syncFromHash();
})();
