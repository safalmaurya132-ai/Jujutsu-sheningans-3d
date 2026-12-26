import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createDaylightRoadTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#323742';
  ctx.fillRect(0, 0, size, size);

  // Fine asphalt grain
  for (let i = 0; i < 18000; i++) {
    const v = 42 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  // Subtle tire-wear tracks
  ctx.fillStyle = 'rgba(18,22,28,0.22)';
  ctx.fillRect(96, 0, 72, size);
  ctx.fillRect(344, 0, 72, size);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParkGrassTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4c9c4e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6000; i++) {
    const g = 132 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.45)},${g},${Math.floor(g * 0.46)})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSubwayTileTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4dce6';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(70,82,98,0.45)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= size; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
  }
  for (let x = 0; x <= size; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
  }
  // Classic Japanese subway blue accent stripe
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 112, size, 28);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningTexture(col1 = '#dc2626', col2 = '#f8fafc') {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? col1 : col2;
    ctx.fillRect(i * 32, 0, 32, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCaveRockTexture(baseHex = '#1d212b', veinHex = '#38bdf8') {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const v = 18 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 8},0.6)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
  }
  ctx.strokeStyle = veinHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    let x = Math.random() * size, y = Math.random() * size;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 60;
      y += (Math.random() - 0.5) * 60;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlazaTileTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd2dc';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3500; i++) {
    const v = 188 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(65, 74, 88, 0.48)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDaylightBuildingTexture(wallColor = '#cfd6e0', windowColor = '#4a77a8') {
  const w = 512, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, w, h);

  const cols = 6, rows = 8, padX = 14, padY = 12;
  const winW = (w - padX * (cols + 1)) / cols;
  const winH = (h - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, r * (winH + padY), w, 5);
    for (let col = 0; col < cols; col++) {
      const x = padX + col * (winW + padX);
      const y = padY + r * (winH + padY);
      const grad = ctx.createLinearGradient(x, y, x + winW, y + winH);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.45, windowColor);
      grad.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, winW, winH);

      // Diagonal glass sky reflection highlight
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + winW * 0.55, y); ctx.lineTo(x, y + winH * 0.65);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 3;
      ctx.strokeRect(x, y, winW, winH);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title, sub, bg = '#1c2433', accent = '#ffd000') {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  ctx.fillStyle = accent;
  ctx.font = '800 24px sans-serif';
  ctx.fillText(sub, 256, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRobloxFaceTexture(characterId = 'yuji') {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5ccb0';
  ctx.fillRect(0, 0, 512, 256);
  const cx = 256;
  const isSukuna = characterId === 'sukuna';

  const drawEye = (ox, flip) => {
    ctx.save();
    ctx.translate(cx + ox, 124);
    ctx.scale(flip, 1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-24, -6); ctx.lineTo(22, -11); ctx.lineTo(18, 12); ctx.lineTo(-20, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = isSukuna ? '#e01638' : '#8f5228';
    ctx.beginPath(); ctx.ellipse(2, 0, 10, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#100a08';
    ctx.beginPath(); ctx.arc(2, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-3, -4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111116'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(23, -12); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-24, -24); ctx.lineTo(20, -17); ctx.stroke();
    if (isSukuna) {
      ctx.fillStyle = '#ff244c';
      ctx.beginPath(); ctx.ellipse(-4, 23, 10, 4, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.stroke();
    } else {
      ctx.strokeStyle = '#754b3a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-10, 20); ctx.lineTo(10, 22); ctx.stroke();
    }
    ctx.restore();
  };

  drawEye(-38, 1);
  drawEye(38, -1);

  if (isSukuna) {
    ctx.strokeStyle = '#141418'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx - 26, 54); ctx.quadraticCurveTo(cx, 76, cx + 26, 54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 62); ctx.lineTo(cx, 92); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 86, 152); ctx.lineTo(cx - 52, 164);
    ctx.moveTo(cx + 86, 152); ctx.lineTo(cx + 52, 164);
    ctx.stroke();
  }

  ctx.strokeStyle = '#2e1612'; ctx.lineWidth = 4;
  ctx.beginPath();
  if (isSukuna) {
    ctx.moveTo(cx - 26, 182); ctx.quadraticCurveTo(cx + 4, 198, cx + 32, 176);
  } else {
    ctx.moveTo(cx - 20, 182); ctx.quadraticCurveTo(cx, 190, cx + 20, 180);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRobloxTorsoTexture(characterId = 'yuji') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const isSukuna = characterId === 'sukuna';

  if (!isSukuna) {
    ctx.fillStyle = '#171d2e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#cf273b';
    ctx.beginPath(); ctx.moveTo(88, 0); ctx.lineTo(168, 0); ctx.lineTo(128, 56); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0d101a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(128, 52); ctx.lineTo(128, 256); ctx.stroke();
    ctx.fillStyle = '#f7c948';
    ctx.beginPath(); ctx.arc(128, 72, 11, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#ebe6df';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f5ccb0';
    ctx.beginPath(); ctx.moveTo(86, 0); ctx.lineTo(170, 0); ctx.lineTo(128, 86); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#14141a'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(78, 0); ctx.lineTo(128, 92); ctx.lineTo(178, 0); ctx.stroke();
    ctx.fillStyle = '#14141a';
    ctx.fillRect(0, 178, 256, 56);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
