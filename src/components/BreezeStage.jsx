import React, { useEffect, useRef } from 'react';
import { assetUrl } from '../lib/routes.js';

const PETAL_SOURCES = [
  '/assets/art/petal-1.webp',
  '/assets/art/petal-2.webp',
  '/assets/art/petal-3.webp',
  '/assets/art/petal-4.webp',
];

const BRANCH_CONFIG = [
  { selector: '.home-editorial .garden-transition', pseudo: '::before', dir: 1, flipX: 1, flipY: 1, weight: 1.08, px: 0.98, py: 0.24 },
  { selector: '.home-editorial .home-hotel', pseudo: '::before', dir: 1, flipX: 1, flipY: 1, weight: 0.96, px: 0.98, py: 0.24 },
  { selector: '.home-editorial .home-breakfast', pseudo: '::before', dir: -1, flipX: -1, flipY: 1, weight: 1.02, px: 0.02, py: 0.24 },
  { selector: '.home-editorial .home-spaces', pseudo: '::before', dir: 1, flipX: 1, flipY: 1, weight: 0.94, px: 0.98, py: 0.24 },
  { selector: '.home-editorial .home-guide', pseudo: '::after', dir: -1, flipX: -1, flipY: -1, weight: 1.0, px: 0.02, py: 0.76 },
  { selector: '.site-footer', pseudo: '::after', dir: 1, flipX: 1, flipY: 1, weight: 0.76, px: 0.94, py: 0.99, noPetals: true },
];

// Normalized blossom cluster coordinates inside src/art/bougainvillea.webp
const BLOSSOM_ANCHORS = [
  [0.70, 0.16],
  [0.66, 0.48],
  [0.80, 0.80],
  [0.45, 0.41],
  [0.38, 0.56],
  [0.88, 0.17],
];

function createBlurredCopy(img, blurPx = 1.6) {
  const pad = Math.ceil(blurPx * 3);
  const canvas = document.createElement('canvas');
  canvas.width = img.width + pad * 2;
  canvas.height = img.height + pad * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.filter = `blur(${blurPx}px)`;
  ctx.drawImage(img, pad, pad);
  return canvas;
}

function measurePseudo(branch) {
  const cs = getComputedStyle(branch.node, branch.pseudo);
  const w = parseFloat(cs.width);
  const h = parseFloat(cs.height);
  if (!w || !h) {
    branch.metrics = null;
    return;
  }
  const alignX = cs.left !== 'auto' ? 'left' : (cs.right !== 'auto' ? 'right' : 'left');
  const offsetX = alignX === 'left'
    ? (cs.left !== 'auto' ? parseFloat(cs.left) || 0 : 0)
    : (parseFloat(cs.right) || 0);
  const alignY = cs.top !== 'auto' ? 'top' : (cs.bottom !== 'auto' ? 'bottom' : 'top');
  const offsetY = alignY === 'top'
    ? (cs.top !== 'auto' ? parseFloat(cs.top) || 0 : 0)
    : (parseFloat(cs.bottom) || 0);
  branch.metrics = { w, h, alignX, offsetX, alignY, offsetY };
}

function computeBranchRect(branch, elRect, gardenY) {
  const m = branch.metrics;
  if (!m) return null;
  const x = m.alignX === 'left'
    ? elRect.left + m.offsetX
    : elRect.right - m.offsetX - m.w;
  const y = m.alignY === 'top'
    ? elRect.top + m.offsetY + gardenY
    : elRect.bottom - m.offsetY - m.h + gardenY;
  return { x, y, w: m.w, h: m.h };
}

function getAnchorPoint(branch, rect, anchor, rzRad = 0) {
  const u = branch.flipX < 0 ? 1 - anchor[0] : anchor[0];
  const v = branch.flipY < 0 ? 1 - anchor[1] : anchor[1];
  const rawX = rect.x + u * rect.w;
  const rawY = rect.y + v * rect.h;
  const pivotX = rect.x + branch.px * rect.w;
  const pivotY = rect.y + branch.py * rect.h;
  const dx = rawX - pivotX;
  const dy = rawY - pivotY;
  const cos = Math.cos(rzRad);
  const sin = Math.sin(rzRad);
  return {
    x: pivotX + dx * cos - dy * sin,
    y: pivotY + dx * sin + dy * cos,
  };
}

function drawPetal3D(ctx, img, x, y, size, roll, yaw, pitch, flutter, alpha) {
  const cosYaw = Math.cos(yaw);
  const cosPitch = Math.cos(pitch);
  const sx = (Math.abs(cosYaw) * 0.88 + 0.12) * Math.sign(cosYaw || 1);
  const sy = (Math.abs(cosPitch) * 0.86 + 0.14) * Math.sign(cosPitch || 1);
  const lightFactor = 0.76 + Math.abs(cosYaw * cosPitch) * 0.24;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.transform(sx, flutter * 0.08, flutter * 0.16, sy, 0, 0);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * lightFactor));
  const half = size / 2;
  ctx.drawImage(img, -half, -half, size, size);
  ctx.restore();
}

export function BreezeStage() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const branches = BRANCH_CONFIG.map((cfg, index) => {
      const node = document.querySelector(cfg.selector);
      if (!node) return null;
      return {
        ...cfg,
        node,
        metrics: null,
        phase: index * 1.41 + 0.35,
        freq: 0.62 + (index % 3) * 0.18,
        rzRad: 0,
        clusters: cfg.noPetals ? [] : BLOSSOM_ANCHORS.map((anchor, cIdx) => ({
          anchor,
          sprite: (index + cIdx) % PETAL_SOURCES.length,
          sizeRatio: 0.048 + ((index + cIdx) % 3) * 0.012,
          phase: index * 2.1 + cIdx * 1.17,
          speed: 1.8 + ((index + cIdx) % 4) * 0.38,
        })),
      };
    }).filter(Boolean);

    const measureBranches = () => {
      branches.forEach(measurePseudo);
    };

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureBranches();
    };
    resize();

    const sprites = [];
    const softSprites = [];
    let loaded = 0;
    let canceled = false;

    PETAL_SOURCES.forEach((src, index) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (canceled) return;
        sprites[index] = img;
        softSprites[index] = createBlurredCopy(img, 1.5);
        loaded += 1;
      };
      img.src = assetUrl(src);
    });

    const maxLocalPetals = width < 760 ? 8 : 14;
    const localPetals = [];

    let lastScrollY = window.scrollY;
    let lastTime = performance.now();
    let rafId = 0;
    let gust = 0;
    let gustVel = 0;
    let windBurst = 0;
    let spawnCooldown = 0;
    let canvasHasContent = false;

    const resetBranches = () => {
      branches.forEach(branch => {
        branch.node.style.removeProperty('--breeze-rz');
        branch.node.style.removeProperty('--breeze-ry');
        branch.node.style.removeProperty('--breeze-rx');
        branch.node.style.removeProperty('--breeze-skew');
      });
    };

    const spawnLocalPetal = (branch, anchorPoint, rect, scrollDir) => {
      if (localPetals.length >= maxLocalPetals) return;
      const maxRadius = Math.min(135, Math.max(46, rect.w * 0.24));
      const life = 1.1 + Math.random() * 0.8;
      // Gently drift inward away from the screen edge the branch grows from
      const inwardDir = -branch.dir;
      localPetals.push({
        sprite: Math.floor(Math.random() * PETAL_SOURCES.length),
        originX: anchorPoint.x,
        originY: anchorPoint.y,
        x: anchorPoint.x + (Math.random() - 0.5) * 14,
        y: anchorPoint.y + (Math.random() - 0.5) * 14,
        vx: inwardDir * (20 + Math.random() * 34),
        vy: 14 + Math.random() * 26 - scrollDir * 10,
        maxRadius,
        size: Math.min(26, Math.max(12, rect.w * (0.042 + Math.random() * 0.022))),
        age: 0,
        life,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 2.2 + Math.random() * 1.4,
        roll: Math.random() * Math.PI * 2,
        rollSpeed: (Math.random() - 0.5) * 2.4,
        yaw: Math.random() * Math.PI * 2,
        yawSpeed: (1.9 + Math.random() * 2.2) * (Math.random() < 0.5 ? -1 : 1),
        pitch: Math.random() * Math.PI * 2,
        pitchSpeed: (1.5 + Math.random() * 1.8) * (Math.random() < 0.5 ? -1 : 1),
        soft: Math.random() < 0.35,
      });
    };

    const tick = now => {
      if (canceled || document.hidden || reduced.matches) {
        rafId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now / 1000;

      // PASS 1 (READS ONLY): read scroll & visible branch geometry without touching inline styles
      const currentY = window.scrollY;
      const visibleBranches = [];
      for (let i = 0; i < branches.length; i += 1) {
        const branch = branches[i];
        if (!branch.metrics) continue;
        const elRect = branch.node.getBoundingClientRect();
        const gardenY = parseFloat(branch.node.style.getPropertyValue('--garden-y')) || 0;
        const rect = computeBranchRect(branch, elRect, gardenY);
        if (!rect) continue;
        if (rect.y + rect.h < -120 || rect.y > height + 120) continue;
        visibleBranches.push({ branch, rect });
      }

      const scrollDelta = currentY - lastScrollY;
      lastScrollY = currentY;
      const clampedScroll = Math.max(-160, Math.min(160, scrollDelta));
      const absScroll = Math.abs(clampedScroll);
      const scrollDir = Math.sign(clampedScroll || 0);

      // Spring-damper elastic wind flex driven by scroll impulses
      const targetGust = Math.max(-2.1, Math.min(2.1, clampedScroll / 22));
      const stiffness = 16;
      const damping = 4.4;
      gustVel += (stiffness * (targetGust - gust) - damping * gustVel) * dt;
      gust += gustVel * dt;

      windBurst += (absScroll * 0.036 - windBurst * 2.4) * dt;
      windBurst = Math.max(0, Math.min(2.5, windBurst));
      spawnCooldown = Math.max(0, spawnCooldown - dt);

      // PASS 2 (WRITES ONLY): root-hinged 3D flex only on visible branches
      for (let i = 0; i < visibleBranches.length; i += 1) {
        const { branch } = visibleBranches[i];
        const ambient = Math.sin(t * branch.freq + branch.phase) * 0.68
          + Math.sin(t * branch.freq * 1.85 + branch.phase * 1.2) * 0.32;
        const flutter = Math.sin(t * 3.1 + branch.phase * 1.9) * (0.14 + windBurst * 0.34);
        const flex = (ambient * 0.62 + gust * 1.35 + flutter) * branch.weight;

        const rz = flex * 5.2 * branch.dir;
        const ry = (ambient * 5.4 + gust * 14.5) * branch.dir;
        const rx = ambient * 2.6 + Math.abs(gust) * 6.2 + flutter * 1.8;
        const skew = flex * 2.1 * branch.dir;

        branch.rzRad = (rz * Math.PI) / 180;
        branch.node.style.setProperty('--breeze-rz', `${rz.toFixed(2)}deg`);
        branch.node.style.setProperty('--breeze-ry', `${ry.toFixed(2)}deg`);
        branch.node.style.setProperty('--breeze-rx', `${rx.toFixed(2)}deg`);
        branch.node.style.setProperty('--breeze-skew', `${skew.toFixed(2)}deg`);
      }

      // Skip canvas clear/redraw entirely when nothing visible needs drawing
      if (visibleBranches.length === 0 && localPetals.length === 0) {
        if (canvasHasContent) {
          ctx.clearRect(0, 0, width, height);
          canvasHasContent = false;
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      canvasHasContent = false;

      if (loaded > 0) {
        // Layer A: On-branch 3D blossom flutter strictly anchored on visible branch clusters
        for (let b = 0; b < visibleBranches.length; b += 1) {
          const { branch, rect } = visibleBranches[b];
          const flutterEnergy = Math.min(1, 0.24 + windBurst * 0.42 + Math.abs(gust) * 0.26);
          const alpha = 0.26 + Math.min(0.52, windBurst * 0.26 + Math.abs(gust) * 0.16);

          for (let c = 0; c < branch.clusters.length; c += 1) {
            const cluster = branch.clusters[c];
            const img = sprites[cluster.sprite];
            if (!img) continue;
            const pt = getAnchorPoint(branch, rect, cluster.anchor, branch.rzRad);
            const osc = Math.sin(t * cluster.speed + cluster.phase);
            const osc2 = Math.cos(t * cluster.speed * 1.35 + cluster.phase);
            const offsetX = (osc * 5.5 + gust * 4.5 * branch.dir) * flutterEnergy;
            const offsetY = (osc2 * 4.2 + Math.abs(gust) * 2.5) * flutterEnergy;
            const size = rect.w * cluster.sizeRatio;
            const roll = osc * 0.42 * flutterEnergy + branch.rzRad * 0.7;
            const yaw = osc2 * (0.52 + flutterEnergy * 0.65);
            const pitch = osc * (0.36 + flutterEnergy * 0.45);

            drawPetal3D(ctx, img, pt.x + offsetX, pt.y + offsetY, size, roll, yaw, pitch, osc2, alpha);
            canvasHasContent = true;
          }
        }

        // Layer B: Short-lived local scroll-shed petals ONLY around visible branches when scrolling
        if (absScroll > 2 && spawnCooldown <= 0 && visibleBranches.length > 0) {
          const petalSources = visibleBranches.filter(v => !v.branch.noPetals);
          if (petalSources.length > 0) {
            const burstCount = absScroll > 26 ? 2 : 1;
            for (let i = 0; i < burstCount; i += 1) {
              const pick = petalSources[Math.floor(Math.random() * petalSources.length)];
              const anchor = BLOSSOM_ANCHORS[Math.floor(Math.random() * BLOSSOM_ANCHORS.length)];
              const pt = getAnchorPoint(pick.branch, pick.rect, anchor, pick.branch.rzRad);
              spawnLocalPetal(pick.branch, pt, pick.rect, scrollDir);
            }
            spawnCooldown = absScroll > 30 ? 0.08 : 0.14;
          }
        }

        for (let i = localPetals.length - 1; i >= 0; i -= 1) {
          const p = localPetals[i];
          p.age += dt;
          const progress = p.age / p.life;
          if (progress >= 1) {
            localPetals.splice(i, 1);
            continue;
          }

          const sway = Math.sin(t * p.swayFreq + p.swayPhase);
          p.x += (p.vx + sway * 18) * dt;
          p.y += (p.vy + Math.abs(sway) * 8) * dt;
          p.roll += p.rollSpeed * dt;
          p.yaw += p.yawSpeed * dt;
          p.pitch += p.pitchSpeed * dt;

          // Keep strictly inside the tight local halo around the spawn branch anchor
          const dx = p.x - p.originX;
          const dy = p.y - p.originY;
          const dist = Math.hypot(dx, dy);
          if (dist > p.maxRadius) {
            const clampScale = p.maxRadius / dist;
            p.x = p.originX + dx * clampScale;
            p.y = p.originY + dy * clampScale;
            p.vx *= 0.85;
            p.vy *= 0.85;
          }

          // Smooth fade in (0 -> 0.82) then dissolve cleanly back to 0 near branch edge
          const fadeIn = Math.min(1, progress / 0.18);
          const fadeOut = Math.pow(Math.max(0, 1 - Math.max(0, (progress - 0.35) / 0.65)), 1.4);
          const distFade = Math.max(0, 1 - Math.pow(Math.min(1, dist / p.maxRadius), 2.4));
          const alpha = 0.82 * fadeIn * fadeOut * distFade;

          const drawImg = p.soft ? (softSprites[p.sprite] || sprites[p.sprite]) : sprites[p.sprite];
          if (!drawImg || alpha <= 0.01) continue;
          drawPetal3D(ctx, drawImg, p.x, p.y, p.size, p.roll, p.yaw, p.pitch, sway, alpha);
          canvasHasContent = true;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (canceled || document.hidden || reduced.matches || rafId) return;
      lastTime = performance.now();
      lastScrollY = window.scrollY;
      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        startLoop();
      }
    };

    const onReducedChange = () => {
      if (reduced.matches) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        localPetals.length = 0;
        ctx.clearRect(0, 0, width, height);
        canvasHasContent = false;
        resetBranches();
      } else {
        measureBranches();
        startLoop();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    reduced.addEventListener('change', onReducedChange);
    startLoop();

    return () => {
      canceled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onReducedChange);
      ctx.clearRect(0, 0, width, height);
      resetBranches();
    };
  }, []);

  return <canvas ref={canvasRef} className="breeze-canvas" aria-hidden="true" />;
}
