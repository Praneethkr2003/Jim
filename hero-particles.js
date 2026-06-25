// Wavy dot field + silhouette poses sampled from reference artwork
(function () {
  'use strict';

  const BASE_R = 2;
  const POSE_CYCLE_MS = 4500;
  const WAVE = { r: 255, g: 255, b: 255 };

  const POSES = [
    { name: 'Bodybuilder', src: 'images/pose-bodybuilder.png' },
    { name: 'Runner', src: 'images/pose-runner.png' },
    { name: 'Overhead Press', src: 'images/pose-overhead-press.png' }
  ];

  const PLACEMENT = { cx: 0.68, cy: 0.54, size: 0.62 };

  function waveOffset(col, row, t) {
    const x = col * 0.25;
    const y = row * 0.25;
    return {
      x: Math.cos(y + t * 0.55) * 3,
      y: Math.sin(x + t) * 7 + Math.cos(y + t * 0.65) * 5
    };
  }

  function waveAlpha(col, row, t) {
    const x = col * 0.22;
    const y = row * 0.2;
    return 0.09 + 0.09 * (0.5 + 0.5 * Math.sin(x + y + t * 1.3));
  }

  function samplePoseFromImage(img, width, height, cols, rows) {
    const sc = document.createElement('canvas');
    sc.width = width;
    sc.height = height;
    const sctx = sc.getContext('2d', { willReadFrequently: true });

    sctx.fillStyle = '#fff';
    sctx.fillRect(0, 0, width, height);

    const maxSize = Math.min(width, height) * PLACEMENT.size;
    const aspect = img.naturalWidth / img.naturalHeight;
    let dw, dh;
    if (aspect >= 1) {
      dw = maxSize;
      dh = maxSize / aspect;
    } else {
      dh = maxSize;
      dw = maxSize * aspect;
    }

    const dx = width * PLACEMENT.cx - dw * 0.5;
    const dy = height * PLACEMENT.cy - dh * 0.5;

    sctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, dw, dh);

    const data = sctx.getImageData(0, 0, width, height).data;
    const cellWGrid = width / cols;
    const cellHGrid = height / rows;
    const set = new Set();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let hits = 0;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            const px = ((c + (sx + 0.5) / 4) * cellWGrid) | 0;
            const py = ((r + (sy + 0.5) / 4) * cellHGrid) | 0;
            const i = (py * width + px) * 4;
            const lum = data[i] + data[i + 1] + data[i + 2];
            if (lum < 360) hits++;
          }
        }
        if (hits >= 2) set.add(c + ',' + r);
      }
    }

    return set;
  }

  function loadPoseImages() {
    return Promise.all(POSES.map(pose => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ ...pose, img });
      img.onerror = () => reject(new Error('Could not load ' + pose.src));
      img.src = pose.src;
    })));
  }

  function init() {
    const canvas = document.getElementById('heroCanvas');
    const hero = document.getElementById('hero');
    const poseLabel = document.getElementById('poseLabel');
    if (!canvas || !hero) return;

    const ctx = canvas.getContext('2d');
    let cols = 0;
    let rows = 0;
    let dots = [];
    let poseSets = [];
    let loadedPoses = [];
    let currentPose = 0;
    let prevPose = 0;
    let poseProgress = 0;
    let crossfade = 1;
    let poseActive = true;
    let lastTime = 0;
    let autoTimer = null;
    let userInteracting = false;
    let animTime = 0;
    let animStarted = false;

    const mouse = { x: -9999, y: -9999 };

    function gapX() { return canvas.width / cols; }
    function gapY() { return canvas.height / rows; }

    function buildDots() {
      dots = [];
      const gx = gapX();
      const gy = gapY();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          dots.push({
            col: c,
            row: r,
            baseX: gx * (c + 0.5),
            baseY: gy * (r + 0.5),
            poseAlpha: 0
          });
        }
      }
    }

    function rebuildPoses() {
      if (!loadedPoses.length) return;
      poseSets = loadedPoses.map(p =>
        samplePoseFromImage(p.img, canvas.width, canvas.height, cols, rows)
      );
    }

    function resize() {
      canvas.width = hero.offsetWidth;
      canvas.height = hero.offsetHeight;
      cols = Math.max(52, Math.floor(canvas.width / 10));
      rows = Math.max(30, Math.floor(canvas.height / 10));
      buildDots();
      rebuildPoses();
    }

    function poseStrength(col, row) {
      const key = col + ',' + row;
      const cur = poseSets[currentPose]?.has(key) ? poseProgress : 0;
      const prev = (crossfade < 1 && poseSets[prevPose]?.has(key))
        ? (1 - crossfade) * poseProgress
        : 0;
      return Math.min(1, Math.max(cur, prev));
    }

    function advancePose() {
      if (!poseSets.length) return;
      prevPose = currentPose;
      currentPose = (currentPose + 1) % POSES.length;
      poseProgress = 0;
      crossfade = 0;
      poseActive = true;
      setPoseLabel(POSES[currentPose].name);
    }

    function setPoseLabel(name) {
      if (!poseLabel) return;
      poseLabel.textContent = name;
      poseLabel.classList.add('visible');
    }

    function scheduleAutoCycle() {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => {
        if (!userInteracting) advancePose();
      }, POSE_CYCLE_MS);
    }

    function startAnimation() {
      if (animStarted) return;
      animStarted = true;
      setPoseLabel(POSES[0].name);
      scheduleAutoCycle();
      requestAnimationFrame(ts => { lastTime = ts; animate(ts); });
    }

    function animate(ts) {
      const dt = Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;
      animTime += dt * 0.85;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (poseActive) poseProgress = Math.min(1, poseProgress + dt * 1.2);
      else poseProgress = Math.max(0, poseProgress - dt * 1.8);

      if (crossfade < 1) crossfade = Math.min(1, crossfade + dt * 1.6);

      dots.forEach(d => {
        const sil = poseStrength(d.col, d.row);
        d.poseAlpha += (sil - d.poseAlpha) * 0.1;
        const wave = waveOffset(d.col, d.row, animTime);
        const leftFade = d.col / cols < 0.3 ? Math.max(0, (d.col / cols - 0.1) / 0.2) : 1;

        const waveMix = 1 - sil;
        const drawX = d.baseX + wave.x * waveMix;
        const drawY = d.baseY + wave.y * waveMix;

        const dx = drawX - mouse.x;
        const dy = drawY - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ripple = dist < 100 ? (1 - dist / 100) * 0.4 * waveMix : 0;

        if (sil > 0.08) {
          const silAlpha = Math.min(1, sil * d.poseAlpha);
          const silR = BASE_R + sil * 3.2;

          ctx.fillStyle = 'rgba(255,255,255,' + (silAlpha * 0.3) + ')';
          ctx.beginPath();
          ctx.arc(drawX, drawY, silR * 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255,255,255,' + silAlpha + ')';
          ctx.beginPath();
          ctx.arc(drawX, drawY, silR, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        const wAlpha = waveAlpha(d.col, d.row, animTime) * leftFade;
        const alpha = Math.min(1, wAlpha + ripple);
        const radius = BASE_R + ripple * 1.2;

        if (leftFade < 0.12) return;

        ctx.fillStyle = 'rgba(' + WAVE.r + ',' + WAVE.g + ',' + WAVE.b + ',' + alpha + ')';
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      requestAnimationFrame(animate);
    }

    hero.addEventListener('mousemove', e => {
      const rect = hero.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    });

    hero.addEventListener('mouseleave', () => {
      mouse.x = -9999;
      mouse.y = -9999;
      userInteracting = false;
      scheduleAutoCycle();
    });

    hero.addEventListener('mouseenter', () => {
      userInteracting = true;
      clearInterval(autoTimer);
    });

    hero.addEventListener('click', e => {
      if (e.target.closest('.hero-content a, .hero-content button')) return;
      advancePose();
    });

    hero.addEventListener('touchstart', e => {
      if (e.target.closest('.hero-content a, .hero-content button')) return;
      userInteracting = true;
      clearInterval(autoTimer);
      const t = e.touches[0];
      const rect = hero.getBoundingClientRect();
      mouse.x = t.clientX - rect.left;
      mouse.y = t.clientY - rect.top;
      advancePose();
    }, { passive: true });

    hero.addEventListener('touchmove', e => {
      const t = e.touches[0];
      const rect = hero.getBoundingClientRect();
      mouse.x = t.clientX - rect.left;
      mouse.y = t.clientY - rect.top;
    }, { passive: true });

    hero.addEventListener('touchend', () => {
      userInteracting = false;
      scheduleAutoCycle();
    });

    resize();
    window.addEventListener('resize', resize);
    startAnimation();

    loadPoseImages()
      .then(poses => {
        loadedPoses = poses;
        rebuildPoses();
        poseProgress = 1;
      })
      .catch(err => console.warn(err.message));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
