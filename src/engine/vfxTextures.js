import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const cache = {};

// 1. Razor-sharp tapered anime slash ribbon (bright white core + feathered energy trail)
export function getSlashRibbonTexture() {
  if (cache.slash) return cache.slash;
  const w = 512, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Outer feathered energy crescent
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(10, h * 0.5);
  ctx.quadraticCurveTo(w * 0.55, 4, w - 8, h * 0.45);
  ctx.quadraticCurveTo(w * 0.55, h * 0.58, 10, h * 0.5);
  ctx.closePath();

  const outerGrad = ctx.createLinearGradient(0, 0, w, 0);
  outerGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  outerGrad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  outerGrad.addColorStop(0.82, 'rgba(255,255,255,1.0)');
  outerGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = outerGrad;
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 14;
  ctx.fill();

  // Sharp inner anime edge streak
  ctx.beginPath();
  ctx.moveTo(40, h * 0.48);
  ctx.quadraticCurveTo(w * 0.58, 14, w - 16, h * 0.44);
  ctx.quadraticCurveTo(w * 0.58, 30, 40, h * 0.48);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.98)';
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.slash = tex;
  return tex;
}

// 2. Crisp 4-point anime hit-flare star + radial glow
export function getHitFlareTexture() {
  if (cache.flare) return cache.flare;
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;

  // Soft radial core
  const rad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 90);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  rad.addColorStop(0.6, 'rgba(255,255,255,0.2)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Sharp 4-point anime cross flare
  ctx.fillStyle = '#ffffff';
  const drawSpike = (rx, ry) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.quadraticCurveTo(cx + rx * 0.18, cy - ry * 0.18, cx + rx, cy);
    ctx.quadraticCurveTo(cx + rx * 0.18, cy + ry * 0.18, cx, cy + ry);
    ctx.quadraticCurveTo(cx - rx * 0.18, cy + ry * 0.18, cx - rx, cy);
    ctx.quadraticCurveTo(cx - rx * 0.18, cy - ry * 0.18, cx, cy - ry);
    ctx.closePath();
    ctx.fill();
  };
  drawSpike(122, 18);
  drawSpike(18, 122);

  // Diagonal minor rays
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-cx, -cy);
  ctx.globalAlpha = 0.7;
  drawSpike(76, 9);
  drawSpike(9, 76);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.flare = tex;
  return tex;
}

// 3. Jagged anime lightning bolt strip (Black Flash & Divergent Fist)
export function getLightningTexture() {
  if (cache.lightning) return cache.lightning;
  const w = 128, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const drawBolt = (x0, y0, x1, y1, width, alpha) => {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const segs = 9;
    let cx = x0, cy = y0;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const nx = x0 + (x1 - x0) * t + (Math.random() - 0.5) * 44;
      const ny = y0 + (y1 - y0) * t;
      ctx.lineTo(nx, ny);
      // Small side fork
      if (i % 3 === 0) {
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + (Math.random() - 0.5) * 48, ny + 35);
        ctx.moveTo(nx, ny);
      }
      cx = nx; cy = ny;
    }
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  drawBolt(64, 16, 64, 496, 10, 0.75);
  drawBolt(64, 16, 64, 496, 4, 1.0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.lightning = tex;
  return tex;
}

// 4. Soft billowing anime smoke puff
export function getSmokePuffTexture() {
  if (cache.smoke) return cache.smoke;
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;

  const blobs = [
    [0, 0, 44], [-18, -10, 32], [18, -8, 30], [-14, 16, 28], [16, 14, 30]
  ];
  blobs.forEach(([ox, oy, r]) => {
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 4, cx + ox, cy + oy, r);
    g.addColorStop(0, 'rgba(240, 245, 255, 0.85)');
    g.addColorStop(0.6, 'rgba(215, 224, 238, 0.45)');
    g.addColorStop(1, 'rgba(200, 210, 225, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.smoke = tex;
  return tex;
}

// 5. Persistent JJS Ground Crack Decal for slams & knockdowns
export function getGroundCrackTexture() {
  if (cache.crack) return cache.crack;
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;

  // Scorched crater center
  const centerGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 175);
  centerGrad.addColorStop(0, 'rgba(12, 14, 20, 0.88)');
  centerGrad.addColorStop(0.45, 'rgba(22, 26, 36, 0.55)');
  centerGrad.addColorStop(1, 'rgba(22, 26, 36, 0)');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, size, size);

  // Jagged radial cracks
  const rays = 11;
  for (let i = 0; i < rays; i++) {
    const baseA = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    let x = cx, y = cy;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const dist = (s / steps) * (175 + Math.random() * 55);
      const a = baseA + (Math.random() - 0.5) * 0.22;
      x = cx + Math.cos(a) * dist;
      y = cy + Math.sin(a) * dist;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(8, 10, 14, 0.95)';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(220, 232, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Concentric fracture ring
  ctx.strokeStyle = 'rgba(10, 12, 18, 0.78)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 74 + (Math.random() - 0.5) * 18;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.crack = tex;
  return tex;
}

// 6. Glowing Hexagonal Cursed-Energy Block Barrier Texture
export function getGuardHexTexture() {
  if (cache.guardHex) return cache.guardHex;
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;

  // Radial barrier glow
  const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
  g.addColorStop(0, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.92, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer & inner hexagons
  const drawHex = (r, lw, alpha) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawHex(106, 5, 0.95);
  drawHex(72, 2.5, 0.65);
  drawHex(38, 2, 0.45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.guardHex = tex;
  return tex;
}
