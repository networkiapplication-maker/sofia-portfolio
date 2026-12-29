(() => {
  const BASE_RADIUS = 250;
  const PULSE_RADIUS = 470;
  const FOLLOW_EASE = 0.18;
  const RADIUS_EASE = 0.12;
  const TOUCH_HOLD_MS = 480;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function sanitizeClone(root) {
    root.querySelectorAll('script').forEach((script) => script.remove());
    root.querySelectorAll('video').forEach((video) => {
      video.removeAttribute('autoplay');
      video.removeAttribute('controls');
      video.muted = true;
      video.setAttribute('tabindex', '-1');
      video.preload = 'metadata';
      video.pause();
    });
    root.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach((el) => {
      el.setAttribute('tabindex', '-1');
    });
  }

  function buildLayer() {
    const originalVideos = Array.from(document.querySelectorAll('video'));
    const sources = Array.from(document.body.children).filter(
      (el) => el.tagName !== 'SCRIPT' && !el.classList.contains('light-reveal')
    );

    const layer = document.createElement('div');
    layer.className = 'light-reveal';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;

    const stage = document.createElement('div');
    stage.className = 'light-reveal-stage';

    sources.forEach((source) => {
      const clone = source.cloneNode(true);
      sanitizeClone(clone);
      if (source.classList.contains('site-header')) layer.appendChild(clone);
      else stage.appendChild(clone);
    });
    layer.appendChild(stage);
    document.body.appendChild(layer);

    Array.from(layer.querySelectorAll('video')).forEach((video, index) => {
      const original = originalVideos[index];
      if (!original) return;
      if (original.poster) video.poster = original.poster;
      const syncTime = () => {
        try {
          video.currentTime = original.currentTime || 0;
        } catch {}
      };
      if (video.readyState >= 1) syncTime();
      else video.addEventListener('loadedmetadata', syncTime, { once: true });
    });

    return { layer, stage };
  }

  const { layer, stage } = buildLayer();
  const siteHeader = document.querySelector('.site-header');
  let headerHeight = siteHeader ? siteHeader.offsetHeight : 0;

  const state = { x: 0, y: 0, tx: 0, ty: 0, r: 0, tr: 0, frame: 0, active: false };
  let hideTimer = 0;

  function paint() {
    layer.style.setProperty('--reveal-x', `${state.x.toFixed(1)}px`);
    layer.style.setProperty('--reveal-y', `${state.y.toFixed(1)}px`);
    layer.style.setProperty('--reveal-r', `${state.r.toFixed(1)}px`);
  }

  function tick() {
    state.frame = 0;
    const follow = reduceMotion ? 1 : FOLLOW_EASE;
    const grow = reduceMotion ? 1 : RADIUS_EASE;
    const dx = state.tx - state.x;
    const dy = state.ty - state.y;
    const dr = state.tr - state.r;
    state.x += dx * follow;
    state.y += dy * follow;
    state.r += dr * grow;
    paint();
    if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4 || Math.abs(dr) > 0.4) {
      state.frame = requestAnimationFrame(tick);
    }
  }

  function requestTick() {
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  function revealAt(clientX, clientY, radius) {
    window.clearTimeout(hideTimer);
    state.tx = clientX;
    state.ty = clientY;
    state.tr = radius;
    if (!state.active) {
      state.active = true;
      state.x = clientX;
      state.y = clientY;
      state.r = 0;
      layer.classList.add('is-active');
    }
    requestTick();
  }

  function withdraw() {
    window.clearTimeout(hideTimer);
    state.active = false;
    state.tr = 0;
    layer.classList.remove('is-active');
    requestTick();
  }

  function syncScroll() {
    if (siteHeader) headerHeight = siteHeader.offsetHeight;
    stage.style.transform = `translate3d(0, ${headerHeight - window.scrollY}px, 0)`;
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    revealAt(event.clientX, event.clientY, BASE_RADIUS);
  }, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    revealAt(event.clientX, event.clientY, PULSE_RADIUS);
    if (event.pointerType === 'touch') {
      hideTimer = window.setTimeout(withdraw, TOUCH_HOLD_MS);
    }
  }, { passive: true });

  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch' || !state.active) return;
    state.tr = BASE_RADIUS;
    requestTick();
  }, { passive: true });

  window.addEventListener('pointercancel', (event) => {
    if (event.pointerType === 'touch') withdraw();
  }, { passive: true });

  document.addEventListener('mouseleave', withdraw);
  window.addEventListener('blur', withdraw);
  window.addEventListener('scroll', syncScroll, { passive: true });
  window.addEventListener('resize', syncScroll);
  syncScroll();
  paint();
})();
