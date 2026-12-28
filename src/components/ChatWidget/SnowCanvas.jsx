import { useEffect, useRef } from 'react';

const MAX_BACK_DRIFT = 46;
const MAX_FRONT_DRIFT = 38;
const FLAKE_COUNT = 68;
const COLUMNS = 96;

function createFlake(width, height, randomY = true) {
  const z = 0.2 + Math.random() * 0.95; // 0.2 far .. 1.15 near
  return {
    x: (Math.random() - 0.1) * width * 1.2,
    y: randomY ? Math.random() * height : -18 - Math.random() * 40,
    z,
    baseRadius: 1.5 + Math.random() * 2.2,
    speedY: 16 + Math.random() * 22,
    swayAmp: 10 + Math.random() * 20,
    swayFreq: 0.6 + Math.random() * 1.1,
    swayPhase: Math.random() * Math.PI * 2,
    rotZ: Math.random() * Math.PI * 2,
    rotSpeedZ: (Math.random() - 0.5) * 1.4,
    tiltPhase: Math.random() * Math.PI * 2,
    tiltSpeed: 0.8 + Math.random() * 1.6,
    isCrystal: z > 0.62 && Math.random() > 0.42,
  };
}

function drawCrystal(ctx, radius, color, alpha) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(0.75, radius * 0.22);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Small crystal side branches
    const branchPos = -radius * 0.56;
    const branchLen = radius * 0.34;
    ctx.beginPath();
    ctx.moveTo(0, branchPos);
    ctx.lineTo(-branchLen * 0.7, branchPos - branchLen * 0.55);
    ctx.moveTo(0, branchPos);
    ctx.lineTo(branchLen * 0.7, branchPos - branchLen * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function buildInitialDrift(cols, baseHeight, variation, phase) {
  const arr = new Float32Array(cols);
  for (let i = 0; i < cols; i += 1) {
    const t = i / (cols - 1);
    const wave =
      Math.sin(t * Math.PI * 2 + phase) * variation * 0.55 +
      Math.sin(t * Math.PI * 4.5 + phase * 1.7) * variation * 0.28 +
      Math.cos(t * Math.PI * 1.2) * variation * 0.17;
    arr[i] = Math.max(2, baseHeight + wave);
  }
  return arr;
}

function depositSnow(heightmap, normX, amount, maxHeight) {
  const center = normX * (heightmap.length - 1);
  const spread = 4.2;
  const start = Math.max(0, Math.floor(center - spread * 2));
  const end = Math.min(heightmap.length - 1, Math.ceil(center + spread * 2));

  for (let i = start; i <= end; i += 1) {
    const dist = i - center;
    const weight = Math.exp(-(dist * dist) / (2 * spread * spread));
    heightmap[i] = Math.min(maxHeight, heightmap[i] + amount * weight);
  }

  // Gentle slope relaxation so drifts stay soft and rounded
  for (let i = 1; i < heightmap.length - 1; i += 1) {
    const avg = (heightmap[i - 1] + heightmap[i + 1]) * 0.5;
    if (heightmap[i] > avg + 1.1) {
      heightmap[i] -= (heightmap[i] - avg) * 0.16;
    }
  }
}

function drawDriftLayer(ctx, heightmap, width, height, fillTop, fillBottom, rimColor) {
  const stepX = width / (heightmap.length - 1);

  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height - heightmap[0]);

  for (let i = 1; i < heightmap.length - 1; i += 1) {
    const xc = (i * stepX + (i + 1) * stepX) * 0.5;
    const yc = (height - heightmap[i] + (height - heightmap[i + 1])) * 0.5;
    ctx.quadraticCurveTo(i * stepX, height - heightmap[i], xc, yc);
  }

  ctx.lineTo(width, height - heightmap[heightmap.length - 1]);
  ctx.lineTo(width, height);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, height - 52, 0, height);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBottom);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle 3D rim highlight along the drift crest
  ctx.beginPath();
  ctx.moveTo(0, height - heightmap[0]);
  for (let i = 1; i < heightmap.length - 1; i += 1) {
    const xc = (i * stepX + (i + 1) * stepX) * 0.5;
    const yc = (height - heightmap[i] + (height - heightmap[i + 1])) * 0.5;
    ctx.quadraticCurveTo(i * stepX, height - heightmap[i], xc, yc);
  }
  ctx.lineTo(width, height - heightmap[heightmap.length - 1]);
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export default function SnowCanvas({ theme }) {
  const canvasRef = useRef(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 380;
    let height = 380;
    let animationId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const driftBack = buildInitialDrift(COLUMNS, 14, 7, 0.7);
    const driftFront = buildInitialDrift(COLUMNS, 9, 5, 2.3);
    let flakes = [];

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(120, rect.width);
      height = Math.max(120, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0) {
        flakes = Array.from({ length: FLAKE_COUNT }, () => createFlake(width, height, true));
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const isDark = themeRef.current === 'dark';
      ctx.clearRect(0, 0, width, height);

      // Draw far snowdrift layer first (3D parallax depth)
      drawDriftLayer(
        ctx,
        driftBack,
        width,
        height,
        isDark ? 'rgba(186, 214, 245, 0.36)' : 'rgba(186, 212, 238, 0.58)',
        isDark ? 'rgba(120, 152, 190, 0.24)' : 'rgba(150, 184, 220, 0.45)',
        isDark ? 'rgba(230, 244, 255, 0.32)' : 'rgba(255, 255, 255, 0.85)'
      );

      // Update & draw 3D snowflakes sorted loosely by depth
      const sorted = [...flakes].sort((a, b) => a.z - b.z);
      for (const f of sorted) {
        const sway = Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp * f.z;
        f.y += f.speedY * f.z * dt;
        f.rotZ += f.rotSpeedZ * dt;
        f.tiltPhase += f.tiltSpeed * dt;

        const screenX = f.x + sway;
        const clampedNormX = Math.max(0, Math.min(1, screenX / width));
        const colIdx = Math.round(clampedNormX * (COLUMNS - 1));
        const targetMap = f.z < 0.6 ? driftBack : driftFront;
        const groundY = height - targetMap[colIdx] + 2;

        if (f.y >= groundY) {
          depositSnow(
            targetMap,
            clampedNormX,
            0.22 + f.z * 0.24,
            f.z < 0.6 ? MAX_BACK_DRIFT : MAX_FRONT_DRIFT
          );
          Object.assign(f, createFlake(width, height, false));
          continue;
        }

        const radius = f.baseRadius * (0.55 + f.z * 1.15);
        const alpha = isDark
          ? Math.min(0.9, 0.25 + f.z * 0.55)
          : Math.min(0.92, 0.42 + f.z * 0.48);
        const tiltY = Math.max(0.32, Math.abs(Math.cos(f.tiltPhase))); // 3D tumble illusion

        ctx.save();
        ctx.translate(screenX, f.y);
        ctx.rotate(f.rotZ);
        ctx.scale(1, tiltY);

        if (f.isCrystal) {
          drawCrystal(
            ctx,
            radius * 1.55,
            isDark ? '#e8f4ff' : '#8cb8e0',
            alpha * (isDark ? 0.9 : 0.78)
          );
        } else {
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.7);
          if (isDark) {
            glow.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
            glow.addColorStop(0.55, `rgba(210, 232, 255, ${alpha * 0.55})`);
            glow.addColorStop(1, 'rgba(210, 232, 255, 0)');
          } else {
            glow.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
            glow.addColorStop(0.55, `rgba(148, 195, 235, ${alpha * 0.68})`);
            glow.addColorStop(1, 'rgba(148, 195, 235, 0)');
          }
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, radius * 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw near snowdrift layer on top for 3D depth separation
      drawDriftLayer(
        ctx,
        driftFront,
        width,
        height,
        isDark ? 'rgba(232, 244, 255, 0.72)' : 'rgba(255, 255, 255, 0.95)',
        isDark ? 'rgba(168, 202, 236, 0.52)' : 'rgba(212, 229, 245, 0.88)',
        isDark ? 'rgba(255, 255, 255, 0.68)' : 'rgba(165, 198, 228, 0.72)'
      );

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="jivo-snow-canvas" aria-hidden="true" />;
}
