(function () {
  'use strict';

  const ASSETS = [
    'images/hero.png',
    'images/pose-bodybuilder.png',
    'images/pose-runner.png',
    'images/pose-overhead-press.png'
  ];

  const MIN_LOAD_MS = 1400;
  const FADE_MS = 700;

  const loader = document.getElementById('loader');
  const loaderBarFill = document.getElementById('loaderBarFill');
  const loaderPercent = document.getElementById('loaderPercent');
  const cursor = document.getElementById('cursor');
  const cursorRing = cursor?.querySelector('.cursor-ring');
  const cursorDot = cursor?.querySelector('.cursor-dot');

  let progress = 0;
  let targetProgress = 0;
  let loadStarted = performance.now();
  let cursorEnabled = false;
  let mouseX = -100;
  let mouseY = -100;
  let ringX = -100;
  let ringY = -100;

  function setTarget(value) {
    targetProgress = Math.max(targetProgress, value);
  }

  function tickProgress() {
    progress += (targetProgress - progress) * 0.12;
    if (Math.abs(targetProgress - progress) < 0.4) progress = targetProgress;

    const rounded = Math.round(progress);
    if (loaderBarFill) loaderBarFill.style.width = rounded + '%';
    if (loaderPercent) loaderPercent.textContent = rounded + '%';

    if (progress < 100 || performance.now() - loadStarted < MIN_LOAD_MS) {
      requestAnimationFrame(tickProgress);
    } else {
      finishLoading();
    }
  }

  function preloadImage(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = img.onerror = () => resolve();
      img.src = src;
    });
  }

  function finishLoading() {
    if (!loader || loader.classList.contains('is-done')) return;
    loader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-loaded');

    setTimeout(() => {
      loader.remove();
      enableCursor();
    }, FADE_MS);
  }

  function enableCursor() {
    if (!cursor || !window.matchMedia('(pointer: fine)').matches) return;

    cursorEnabled = true;
    document.body.classList.add('cursor-ready');
    cursor.classList.add('is-visible');
    requestAnimationFrame(animateCursor);
  }

  function animateCursor() {
    if (!cursorEnabled) return;

    ringX += (mouseX - ringX) * 0.14;
    ringY += (mouseY - ringY) * 0.14;

    cursorDot.style.transform = 'translate(' + mouseX + 'px, ' + mouseY + 'px) translate(-50%, -50%)';
    cursorRing.style.transform = 'translate(' + ringX + 'px, ' + ringY + 'px) translate(-50%, -50%)';

    requestAnimationFrame(animateCursor);
  }

  function initCursor() {
    if (!cursor || !window.matchMedia('(pointer: fine)').matches) return;

    document.addEventListener('mousemove', e => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    document.addEventListener('mousedown', () => cursor.classList.add('is-clicking'));
    document.addEventListener('mouseup', () => cursor.classList.remove('is-clicking'));

    const hoverSelector = 'a, button, .btn, input, textarea, select, label, summary, [role="button"]';

    document.addEventListener('mouseover', e => {
      if (e.target.closest(hoverSelector)) cursor.classList.add('is-hover');
    });

    document.addEventListener('mouseout', e => {
      const from = e.target.closest(hoverSelector);
      if (from && (!e.relatedTarget || !from.contains(e.relatedTarget))) {
        cursor.classList.remove('is-hover');
      }
    });
  }

  async function initLoader() {
    if (!loader) {
      enableCursor();
      return;
    }

    loadStarted = performance.now();
    setTarget(8);
    requestAnimationFrame(tickProgress);

    const assetStep = 72 / ASSETS.length;
    await Promise.all(ASSETS.map((src, i) =>
      preloadImage(src).then(() => setTarget(12 + assetStep * (i + 1)))
    ));

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => setTarget(88));
    } else {
      setTarget(88);
    }

    if (document.readyState === 'complete') {
      setTarget(96);
    } else {
      window.addEventListener('load', () => setTarget(96), { once: true });
    }

    setTarget(100);
  }

  initCursor();
  initLoader();
})();
