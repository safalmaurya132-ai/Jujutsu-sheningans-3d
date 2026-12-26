import * as THREE from 'three';
import { setupLighting } from './engine/lighting.js';
import { buildJJSCityMap } from './world/jjsCityMap.js';
import { buildCursedCaveMap, CAVE_ZONES } from './world/cursedCaveMap.js';
import { Fighter } from './combat/fighter.js';
import { DIVERGENT_FIST_STATS } from './characters/yuji/divergent_fist_stats.js';
import { DivergentFistVFX } from './characters/yuji/divergent_fist_vfx.js';
import { MultiplayerManager } from './net/multiplayer.js';
import { getMoveset } from './combat/movesets.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 320);

const lighting = setupLighting(scene, renderer, camera);
lighting.setQuality('HIGH');

const cityMap = buildJJSCityMap(scene);
const caveMap = buildCursedCaveMap(scene);
let activeMap = cityMap;

const vfx = new DivergentFistVFX(scene);

// Game State
let inLobby = true;
let selectedChar = 'yuji';
let selectedMode = '1v1';
let coins = 500;
let lobbyRotY = 0.35;
let camYaw = 0;
let camPitch = 0.32;
let shiftLock = false;
let draggingLobby = false;
let lastDragX = 0;
let currentCaveZoneId = 0;

const player = new Fighter(scene, 'yuji', new THREE.Vector3(0, 0, 0), 100);
player.onFallBounce = (pos) => vfx.spawnFallBounce(pos);
player.onJump = (pos) => vfx.spawnJumpDust(pos);
player.onLand = (pos) => vfx.spawnLandDust(pos);
player.onDashGhost = (f) => vfx.spawnAfterimage(f.root, getAuraColor(f));
player.onAuraWisp = (f) => vfx.spawnAuraWisp(f.root.position, getAuraColor(f));
let enemies = [];

// ==================== P2P MULTIPLAYER (ROOM CODE & JOIN VIA CODE) ====================
const remotePlayers = new Map(); // peerId -> Fighter
const elMpStatus = document.getElementById('mp-status-badge');
const elLobbyCode = document.getElementById('lobby-room-code');
const elHudCode = document.getElementById('hud-room-code');
const elJoinModal = document.getElementById('join-modal');
const elJoinInput = document.getElementById('join-code-input');

const mp = new MultiplayerManager({
  onStatus(text, color) {
    elMpStatus.textContent = text;
    elMpStatus.style.color = color;
  },
  onPeerJoin(peerId, charId = 'yuji') {
    if (!remotePlayers.has(peerId)) {
      const rp = new Fighter(scene, charId, new THREE.Vector3(3, 0, player.root.position.z), 100, {
        label: selectedMode === 'public_ffa' ? 'PLAYER' : 'FRIEND',
        isRemotePlayer: true
      });
      rp.onFallBounce = (pos) => vfx.spawnFallBounce(pos);
      rp.root.visible = !inLobby;
      remotePlayers.set(peerId, rp);
      showBanner('FRIEND JOINED!', '#38ef7d', 1.2);
    }
  },
  onPeerLeave(peerId) {
    const rp = remotePlayers.get(peerId);
    if (rp) {
      scene.remove(rp.root);
      remotePlayers.delete(peerId);
      showBanner('FRIEND LEFT', '#ff7b00', 1.0);
    }
  },
  onModeSync(mode, hostChar, code) {
    selectedMode = mode;
    elLobbyCode.textContent = code;
    elHudCode.textContent = code;
    const labels = {
      '1v1': 'MAP: JJS CITY • 1v1 DUEL',
      'public_ffa': 'MAP: JJS CITY • PUBLIC FFA SERVER',
      'cave': 'MAP: 5-GRADE CURSED CAVE (CO-OP)'
    };
    elModeLabel.textContent = labels[selectedMode] || labels['1v1'];
    elHudModeTag.textContent = (labels[selectedMode] || labels['1v1']).replace('MAP: ', '');
    if (inLobby) enterBattle();
    else {
      // Switch live to host's mode
      enterBattle();
    }
  },
  onState(peerId, msg) {
    let rp = remotePlayers.get(peerId);
    if (!rp) {
      rp = new Fighter(scene, msg.char || 'yuji', new THREE.Vector3(msg.x, 0, msg.z), 100, { label: selectedMode === 'public_ffa' ? 'PLAYER' : 'FRIEND', isRemotePlayer: true });
      rp.onFallBounce = (pos) => vfx.spawnFallBounce(pos);
      remotePlayers.set(peerId, rp);
    }
    rp.root.visible = !inLobby;
    if (msg.char && rp.characterId !== msg.char) rp.swapCharacter(msg.char);
    rp.root.position.lerp(new THREE.Vector3(msg.x, msg.y || 0, msg.z), 0.45);
    rp.facingAngle = msg.rotY;
    rp.root.rotation.y = msg.rotY;
    rp.hp = msg.hp;
    rp.blocking = !!msg.blocking;
    rp.knockdownTimer = msg.kd ? 0.5 : 0;
  },
  onAction(peerId, msg) {
    const rp = remotePlayers.get(peerId);
    if (!rp) return;
    if (msg.action === 'M1') {
      vfx.spawnM1Aura(rp.root.position, rp.getForward(), msg.step || 1, getAuraColor(rp));
      if (selectedMode !== 'cave' && rp.root.position.distanceTo(player.root.position) < 3.4) {
        applyHit(rp, player, msg.step === 4 ? 10 : 6, msg.step === 4 ? 14 : 3.5, 0.4, msg.step === 4 ? 'DELAYED' : 'PRIMARY', { knockdown: msg.step === 4 });
      }
    } else if (msg.action === 'SKILL') {
      vfx.spawnImpact(rp.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), rp.getForward(), msg.slot === 3 ? 'DELAYED' : 'PRIMARY');
      if (selectedMode !== 'cave' && rp.root.position.distanceTo(player.root.position) < 4.2) {
        applyHit(rp, player, 14, 14, 0.65, 'DELAYED', { knockdown: true });
      }
    } else if (msg.action === 'DASH') {
      vfx.spawnDashCone(rp.root.position, rp.getForward(), 0xffffff);
    }
  }
});

// Auto-host a room on startup so the Room Code is immediately shareable!
const initialCode = mp.generateCode();
elLobbyCode.textContent = initialCode;
elHudCode.textContent = initialCode;
mp.hostRoom(initialCode, () => selectedMode, () => selectedChar);

// Join Via Code Modal Handlers
document.getElementById('btn-open-join').addEventListener('click', () => {
  elJoinInput.value = '';
  elJoinModal.classList.remove('hidden');
  elJoinInput.focus();
});
document.getElementById('btn-cancel-join').addEventListener('click', () => {
  elJoinModal.classList.add('hidden');
});
document.getElementById('btn-confirm-join').addEventListener('click', () => {
  const code = elJoinInput.value.trim().toUpperCase();
  if (code.length < 4) return;
  elJoinModal.classList.add('hidden');
  mp.joinRoom(code, selectedChar);
});
document.getElementById('hud-room-btn').addEventListener('click', () => {
  const code = elHudCode.textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  showBanner(`CODE ${code} COPIED!`, '#00e5ff', 0.9);
});


function spawnEnemiesForMode() {
  enemies.forEach((e) => scene.remove(e.root));
  enemies = [];

  if (selectedMode === '1v1') {
    const rivalChar = selectedChar === 'yuji' ? 'sukuna' : 'yuji';
    enemies.push(new Fighter(scene, rivalChar, new THREE.Vector3(0, 0, -9), 120, { label: rivalChar.toUpperCase() + ' (AI)', coinReward: 50 }));
  } else if (selectedMode === 'public_ffa') {
    // Public Free-For-All Server: real players join automatically with no 4P bots!
  } else if (selectedMode === 'cave') {
    // Spawn escalating Curses across all 5 Cave Areas!
    CAVE_ZONES.forEach((z) => {
      for (let i = 0; i < z.count; i++) {
        const offsetX = z.count === 1 ? 0 : (i === 0 ? -5.5 : 5.5);
        const homePos = new THREE.Vector3(offsetX, 0, z.zCenter - 3);
        enemies.push(new Fighter(scene, z.curseId, homePos.clone(), z.hp, {
          gradeLevel: z.id,
          dmg: z.dmg,
          speed: 5.5 + z.id * 1.15,
          coinReward: z.coins,
          glowHex: z.hex,
          homePos,
          label: `${z.grade} CURSE`
        }));
      }
    });
  }
  enemies.forEach((e) => { e.onFallBounce = (pos) => vfx.spawnFallBounce(pos); e.onDashGhost = (f) => vfx.spawnAfterimage(f.root, getAuraColor(f)); e.onAuraWisp = (f) => vfx.spawnAuraWisp(f.root.position, getAuraColor(f)); });
}

let hitstopTimer = 0;
let shakeAmount = 0;
let fovKick = 0;
let comboHits = 0;
let comboTimer = 0;
let bannerTimer = 0;
let gfxIndex = 2;
const gfxLevels = ['LOW', 'MED', 'HIGH'];

// DOM
const elLobby = document.getElementById('lobby-overlay');
const elBattleHud = document.getElementById('battle-hud');
const elCoins = document.getElementById('lobby-coins');
const elHudCoins = document.getElementById('hud-coins');
const elModeLabel = document.getElementById('lobby-mode-label');
const elHudModeTag = document.getElementById('hud-mode-tag');
const elCaveZonePill = document.getElementById('cave-zone-pill');
const elPlayerName = document.getElementById('player-name-text');
const elEnemyName = document.getElementById('enemy-name-text');
const elPlayerHp = document.getElementById('player-hp-fill');
const elPlayerHpText = document.getElementById('player-hp-text');
const elPlayerUlt = document.getElementById('player-ult-fill');
const elPlayerStun = document.getElementById('player-stun-pill');
const elEnemyHp = document.getElementById('enemy-hp-fill');
const elEnemyHpText = document.getElementById('enemy-hp-text');
const elCombo = document.getElementById('combo-counter');
const elBanner = document.getElementById('center-banner');
const elFlash = document.getElementById('impact-flash');
const elSpeedLines = document.getElementById('speed-lines');
const elVignette = document.getElementById('impact-vignette');
const elCrosshair = document.getElementById('shiftlock-crosshair');
const elBtnShiftLock = document.getElementById('btn-shiftlock');

function flashVignette(color = 'rgba(255, 0, 60, 0.85)', ms = 260) {
  elVignette.style.boxShadow = `inset 0 0 95px 28px ${color}`;
  elVignette.style.opacity = '1';
  setTimeout(() => { elVignette.style.opacity = '0'; }, ms);
}

function toggleShiftLock() {
  shiftLock = !shiftLock;
  elCrosshair.classList.toggle('hidden', !shiftLock || inLobby);
  elBtnShiftLock.classList.toggle('active', shiftLock);
  showBanner(shiftLock ? 'SHIFT LOCK: ON' : 'SHIFT LOCK: OFF', shiftLock ? '#00e5ff' : '#cbd5e1', 0.6);
}
function flashSpeedLines(ms = 180) { elSpeedLines.classList.add('active'); setTimeout(() => elSpeedLines.classList.remove('active'), ms); }
const elBfBar = document.getElementById('bf-timing-bar');
const elBfCursor = document.getElementById('bf-cursor');
const elSlotUlt = document.getElementById('slot-ult');

function showBanner(text, color = '#00e5ff', duration = 0.9) {
  elBanner.textContent = text;
  elBanner.style.color = color;
  elBanner.classList.add('show');
  bannerTimer = duration;
}

function triggerImpactFrame(isBlackFlash = false, color = 'rgba(0, 229, 255, 0.25)') {
  if (isBlackFlash) {
    elFlash.style.background = '#000000';
    elFlash.style.mixBlendMode = 'difference';
    elFlash.style.opacity = '1';
    setTimeout(() => {
      elFlash.style.mixBlendMode = 'normal';
      elFlash.style.background = 'rgba(255, 0, 50, 0.45)';
      setTimeout(() => { elFlash.style.opacity = '0'; }, 85);
    }, 65);
  } else {
    elFlash.style.mixBlendMode = 'normal';
    elFlash.style.background = color;
    elFlash.style.opacity = '1';
    setTimeout(() => { elFlash.style.opacity = '0'; }, 70);
  }
}

// ==================== LOBBY INTERACTIONS ====================
document.querySelectorAll('.ff-char-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.ff-char-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedChar = btn.dataset.char;
    player.swapCharacter(selectedChar);
    const displayNames = { yuji: 'YUJI ITADORI', sukuna: 'RYOMEN SUKUNA', gono: 'GONO' };
    elPlayerName.textContent = displayNames[selectedChar] || 'YUJI ITADORI';
    const names = getMoveset(selectedChar).labels;
    [1, 2, 3, 4].forEach((n, i) => { document.getElementById(`name-${n}`).textContent = names[i]; });
  });
});

document.querySelectorAll('.ff-mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.ff-mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode;
    const labels = {
      '1v1': 'MAP: JJS CITY • 1v1 DUEL',
      'public_ffa': 'MAP: JJS CITY • PUBLIC FFA SERVER',
      'cave': 'MAP: 5-GRADE CURSED CAVE (PvE)'
    };
    elModeLabel.textContent = labels[selectedMode];
    elHudModeTag.textContent = labels[selectedMode].replace('MAP: ', '');
  });
});

document.getElementById('lobby-room-btn').addEventListener('click', () => {
  const code = document.getElementById('lobby-room-code').textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  showBanner(`ROOM ${code} COPIED`, '#ffd000', 0.9);
});

function cycleGfx() {
  gfxIndex = (gfxIndex + 1) % gfxLevels.length;
  const lvl = gfxLevels[gfxIndex];
  lighting.setQuality(lvl);
  document.getElementById('btn-gfx').textContent = `GFX: ${lvl}`;
  document.getElementById('lobby-gfx-btn').textContent = `GFX: ${lvl}`;
}
document.getElementById('lobby-gfx-btn').addEventListener('click', cycleGfx);
document.getElementById('btn-gfx').addEventListener('click', cycleGfx);

function enterBattle() {
  inLobby = false;
  elLobby.classList.add('hidden');
  elBattleHud.classList.remove('hidden');
  elCrosshair.classList.toggle('hidden', !shiftLock);

  const isCave = selectedMode === 'cave';
  cityMap.group.visible = !isCave;
  caveMap.group.visible = isCave;
  activeMap = isCave ? caveMap : cityMap;
  lighting.setEnvironmentMode(isCave ? 'CAVE' : 'CITY');
  elCaveZonePill.classList.toggle('hidden', !isCave);
  currentCaveZoneId = 0;

  player.hp = player.maxHp;
  player.ult = 0;
  player.awakened = false;
  player.stunTimer = 0; player.guardBrokenTimer = 0; player.knockdownTimer = 0;
  player.activeMove = null; player.pendingDelayedHit = null;
  const isPublicFFA = selectedMode === 'public_ffa';
  if (isPublicFFA) {
    // Randomize spawn slightly around JJS City Plaza so players don't overlap
    const angle = Math.random() * Math.PI * 2;
    player.root.position.set(Math.cos(angle) * 6.5, 0, Math.sin(angle) * 6.5);
  } else {
    player.root.position.set(0, 0, isCave ? 12 : 7);
  }
  player.facingAngle = Math.PI;
  camYaw = 0;
  camPitch = 0.32;

  spawnEnemiesForMode();
  activeMap.resetProps();
  comboHits = 0;

  if (isPublicFFA) {
    // Clear any old private room players and connect straight to the shared Public Server
    remotePlayers.forEach((rp) => scene.remove(rp.root));
    remotePlayers.clear();
    elHudCode.textContent = 'PUBLIC';
    mp.joinPublicServer(selectedChar);
    showBanner('JOINING PUBLIC FFA...', '#00e5ff', 1.3);
  } else {
    elHudCode.textContent = elLobbyCode.textContent;
    remotePlayers.forEach((rp) => { rp.root.visible = true; });
    mp.sendModeChange(selectedMode, selectedChar);
    showBanner(isCave ? 'ENTER THE CURSED CAVE' : 'FIGHT!', isCave ? '#4ade80' : '#ffffff', 1.1);
  }
}

function returnToLobby() {
  inLobby = true;
  elBattleHud.classList.add('hidden');
  elCrosshair.classList.add('hidden');
  elLobby.classList.remove('hidden');
  enemies.forEach((e) => scene.remove(e.root));
  enemies = [];
  remotePlayers.forEach((rp) => { rp.root.visible = false; });

  if (mp.isPublicServer) {
    remotePlayers.forEach((rp) => scene.remove(rp.root));
    remotePlayers.clear();
    const myCode = elLobbyCode.textContent;
    elHudCode.textContent = myCode;
    mp.hostRoom(myCode, () => selectedMode, () => selectedChar);
  }

  cityMap.group.visible = true;
  caveMap.group.visible = false;
  activeMap = cityMap;
  lighting.setEnvironmentMode('CITY');

  player.hp = player.maxHp;
  player.stunTimer = 0; player.guardBrokenTimer = 0; player.knockdownTimer = 0;
  player.activeMove = null;
  player.root.position.set(0, 0.16, 0);
  elCoins.textContent = coins;
}

document.getElementById('btn-battle').addEventListener('click', enterBattle);
document.getElementById('btn-lobby').addEventListener('click', returnToLobby);

window.addEventListener('pointerdown', (e) => {
  if (!inLobby || e.target.closest('button')) return;
  draggingLobby = true; lastDragX = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (!inLobby || !draggingLobby) return;
  lobbyRotY += (e.clientX - lastDragX) * 0.012;
  lastDragX = e.clientX;
});
window.addEventListener('pointerup', () => { draggingLobby = false; });

// ==================== BATTLE INPUT ====================
const keys = {};
const joyVec = new THREE.Vector2();

window.addEventListener('keydown', (e) => {
  if (inLobby) return;
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === '1') triggerSkill(1);
  if (k === '2') triggerSkill(2);
  if (k === '3') triggerSkill(3);
  if (k === '4') triggerSkill(4);
  if (k === 'g') triggerUlt();
  if (k === ' ') player.startJump();
  if (k === 'q') triggerDash();
  if (k === 'control' || k === 'shift') toggleShiftLock();
  if (k === 'f') {
    if (!player.blocking) player.blockStartTime = performance.now() / 1000;
    player.blocking = true;
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === 'f') player.blocking = false;
});
window.addEventListener('mousedown', (e) => {
  if (inLobby || e.target.closest('button') || e.target.closest('#joystick-zone')) return;
  if (e.button === 0) player.startM1();
});

const joyZone = document.getElementById('joystick-zone');
const joyStick = document.getElementById('joystick-stick');
let joyTouchId = null;

function updateJoy(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.38;
  let dx = clientX - cx, dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec.set(dx / maxR, dy / maxR);
}

joyZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoy(t.clientX, t.clientY);
}, { passive: false });

window.addEventListener('touchmove', (e) => {
  if (joyTouchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
  }
}, { passive: false });

window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null; joyVec.set(0, 0);
      joyStick.style.transform = 'translate(-50%, -50%)';
    }
    if (t.identifier === camTouchId) {
      camTouchId = null;
    }
  }
});

// ==================== 360° ROBLOX-STYLE TOUCH & MOUSE ORBIT CAMERA ====================
let camTouchId = null;
let lastCamX = 0;
let lastCamY = 0;

window.addEventListener('touchstart', (e) => {
  if (inLobby) return;
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) continue;
    const el = document.elementFromPoint(t.clientX, t.clientY);
    if (el && (el.closest('button') || el.closest('#joystick-zone') || el.closest('#hotbar') || el.closest('#action-pad'))) {
      continue;
    }
    if (camTouchId === null) {
      camTouchId = t.identifier;
      lastCamX = t.clientX;
      lastCamY = t.clientY;
    }
  }
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (inLobby || camTouchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === camTouchId) {
      const dx = t.clientX - lastCamX;
      const dy = t.clientY - lastCamY;
      lastCamX = t.clientX;
      lastCamY = t.clientY;
      camYaw -= dx * 0.0068;
      camPitch = THREE.MathUtils.clamp(camPitch - dy * 0.0065, -0.35, 1.25);
    }
  }
}, { passive: true });

// Desktop right-click drag camera support
let mouseCamDrag = false;
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousedown', (e) => {
  if (!inLobby && e.button === 2) {
    mouseCamDrag = true; lastCamX = e.clientX; lastCamY = e.clientY;
  }
});
window.addEventListener('mousemove', (e) => {
  if (!inLobby && mouseCamDrag) {
    camYaw -= (e.clientX - lastCamX) * 0.006;
    camPitch = THREE.MathUtils.clamp(camPitch - (e.clientY - lastCamY) * 0.006, -0.35, 1.25);
    lastCamX = e.clientX; lastCamY = e.clientY;
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 2) mouseCamDrag = false; });

function triggerDash() {
  const res = player.startDash(getMoveInput());
  if (res === 'EVASIVE') {
    vfx.spawnDashDust(player.root.position, player.getForward(), 0x00e5ff);
    vfx.spawnAfterimage(player.root, 0x00e5ff);
    flashSpeedLines(220);
    fovKick = 7.5;
    showBanner('EVASIVE!', '#00e5ff', 0.65);
  } else if (res === 'DASH') {
    vfx.spawnDashDust(player.root.position, player.getForward(), getAuraColor(player));
    vfx.spawnAfterimage(player.root, getAuraColor(player));
    flashSpeedLines(180);
    fovKick = 6.0;
    mp.broadcast({ type: 'ACTION', action: 'DASH' });
  }
}

document.getElementById('btn-m1').addEventListener('pointerdown', (e) => { e.preventDefault(); player.startM1(); });
document.getElementById('btn-dash').addEventListener('pointerdown', (e) => { e.preventDefault(); triggerDash(); });
document.getElementById('btn-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); player.startJump(); });
elBtnShiftLock.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleShiftLock(); });

const btnBlock = document.getElementById('btn-block');
btnBlock.addEventListener('pointerdown', (e) => {
  e.preventDefault(); player.blocking = true; player.blockStartTime = performance.now() / 1000;
});
btnBlock.addEventListener('pointerup', () => { player.blocking = false; });
btnBlock.addEventListener('pointerleave', () => { player.blocking = false; });

[1, 2, 3, 4].forEach((slot) => {
  document.getElementById(`slot-${slot}`).addEventListener('pointerdown', (e) => { e.preventDefault(); triggerSkill(slot); });
});
elSlotUlt.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerUlt(); });

function triggerSkill(slot) {
  const res = player.startSkill(slot);
  if (res === 'BLACK_FLASH_TRIGGERED') showBanner('BLACK FLASH!', '#ff003c', 1.1);
  if (res === true && slot === 2) vfx.spawnCrushingBlowLeap(player.root.position, getAuraColor(player));
  if (res === true && slot === 4) vfx.spawnCounterStance(player.root.position, getAuraColor(player));
  if (res) mp.broadcast({ type: 'ACTION', action: 'SKILL', slot });
}

function triggerUlt() {
  if (player.activateUlt()) {
    vfx.spawnAwakeningBurst(player.root.position, getAuraColor(player), player.characterId);
    showBanner('AWAKENED!', '#ff1e42', 1.2);
    triggerImpactFrame(false, 'rgba(255, 0, 60, 0.38)');
    flashSpeedLines(260);
    shakeAmount = 0.85;
    fovKick = 9.0;
  }
}

function getMoveInput() {
  let ix = joyVec.x, iz = joyVec.y;
  if (keys['a'] || keys['arrowleft']) ix -= 1;
  if (keys['d'] || keys['arrowright']) ix += 1;
  if (keys['w'] || keys['arrowup']) iz -= 1;
  if (keys['s'] || keys['arrowdown']) iz += 1;
  if (ix === 0 && iz === 0) return new THREE.Vector3();

  // Rotate input by current camera yaw so forward = where camera looks!
  const cos = Math.cos(camYaw);
  const sin = Math.sin(camYaw);
  const wx = ix * cos + iz * sin;
  const wz = -ix * sin + iz * cos;
  const v = new THREE.Vector3(wx, 0, wz);
  if (v.lengthSq() > 1) v.normalize();
  return v;
}

function getAuraColor(fighter) {
  if (fighter.meta && fighter.meta.glowHex) return fighter.meta.glowHex;
  return fighter.characterId === 'sukuna' ? 0xff1e42 : (fighter.characterId === 'gono' ? 0xa855f7 : 0x00f0ff);
}

function getNearestEnemy() {
  let best = null, bestD = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = player.root.position.distanceTo(e.root.position);
    if (d < bestD) { bestD = d; best = e; }
  }
  // In Public FFA and 1v1, real players are valid PvP targets (in Cursed Cave they are Co-op teammates!)
  if (selectedMode !== 'cave') {
    remotePlayers.forEach((rp) => {
      if (rp.hp <= 0) return;
      const d = player.root.position.distanceTo(rp.root.position);
      if (d < bestD) { bestD = d; best = rp; }
    });
  }
  return best;
}

// ==================== COMBAT & STUN RESOLUTION ====================
function applyHit(attacker, defender, dmg, kb, stun, mode = 'PRIMARY', opts = {}) {
  if (!defender || defender.hp <= 0 || defender.isInvincible()) return false;
  const now = performance.now() / 1000;
  const dir = defender.root.position.clone().sub(attacker.root.position).setY(0).normalize();

  if (defender.activeMove && defender.activeMove.type === 'MANJI_KICK' && defender.activeMove.counterActive) {
    defender.activeMove.counterActive = false; defender.activeMove.countered = true;
    vfx.spawnManjiCounterKick(defender.root.position, defender.getForward(), getAuraColor(defender));
    showBanner('MANJI COUNTER!', '#00e5ff', 0.9);
    applyHit(defender, attacker, 16, 15, 0.9, 'DELAYED', { knockdown: true });
    return false;
  }

  if (defender.blocking && mode !== 'BLACK_FLASH') {
    const shieldPos = defender.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(dir, -0.55);
    if ((now - defender.blockStartTime) < 0.22) {
      attacker.stunTimer = 1.0; attacker.activeMove = null; hitstopTimer = 0.11;
      fovKick = 7.0; shakeAmount = 0.38;
      vfx.spawnParryBurst(shieldPos, dir);
      showBanner('PERFECT PARRY!', '#ffd000', 0.75);
      triggerImpactFrame(false, 'rgba(255, 208, 0, 0.32)');
      return false;
    }
    defender.guardMeter -= opts.guardBreak ? 100 : dmg * 2.2;
    if (defender.guardMeter <= 0) {
      defender.blocking = false; defender.guardMeter = 100;
      defender.guardBrokenTimer = 1.55; defender.activeMove = null;
      vfx.spawnImpact(shieldPos, dir, 'GUARD_BREAK');
      showBanner('GUARD BROKEN!', '#ffb800', 1.0);
      hitstopTimer = 0.12; shakeAmount = 0.55; fovKick = 6.5;
      return true;
    } else {
      defender.hp = Math.max(0, defender.hp - dmg * 0.2);
      defender.vel.addScaledVector(dir, kb * 0.35);
      vfx.spawnBlockSparks(shieldPos, dir);
      shakeAmount = 0.16;
      return false;
    }
  }

  defender.hp = Math.max(0, defender.hp - dmg);
  defender.hitFlashTimer = 0.085;
  defender.activeMove = null;
  defender.vel.x = dir.x * kb; defender.vel.z = dir.z * kb;

  if (opts.knockdown || mode === 'BLACK_FLASH') defender.triggerFall(mode === 'BLACK_FLASH' ? 11.0 : 7.8, mode === 'BLACK_FLASH' ? 1.45 : 1.15);
  else defender.stunTimer = Math.max(defender.stunTimer, stun);

  const hitPos = defender.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  vfx.spawnImpact(hitPos, dir, mode);
  vfx.spawnDamageNumber(hitPos, dmg, mode);

  if (activeMap.destructibles && activeMap.shatterProp) {
    activeMap.destructibles.forEach((p) => {
      if (p.alive && p.mesh.position.distanceTo(defender.root.position) < p.radius + 1.8) {
        activeMap.shatterProp(p, dir);
        vfx.spawnSmokeRing(p.mesh.position, 6, 4.5, 1.0);
      }
    });
  }

  if (attacker === player) {
    comboHits++; comboTimer = 2.4;
    player.ult = Math.min(100, player.ult + (mode === 'BLACK_FLASH' ? DIVERGENT_FIST_STATS.blackFlashUltGain : 8));
  }

  if (mode === 'BLACK_FLASH') {
    hitstopTimer = DIVERGENT_FIST_STATS.hitstopBlackFlash; shakeAmount = 1.1; fovKick = 12.0;
    flashSpeedLines(320);
    flashVignette('rgba(255, 0, 55, 0.92)', 380);
    triggerImpactFrame(true);
  } else if (mode === 'DELAYED') {
    hitstopTimer = DIVERGENT_FIST_STATS.hitstopHit2; shakeAmount = 0.55; fovKick = 6.5;
    triggerImpactFrame(false, 'rgba(0, 180, 255, 0.25)');
  } else {
    hitstopTimer = 0.04; shakeAmount = 0.24; fovKick = Math.max(fovKick, 3.0);
  }

  if (defender.hp <= 0) {
    if (defender !== player) {
      const reward = defender.meta.coinReward || 30;
      coins += reward;
      showBanner(`+${reward} COINS!`, '#ffd000', 1.2);
      if (selectedMode === 'cave') {
        // Respawn curses after 8s so player can keep grinding!
        defender.respawnTimer = 8.0;
      } else {
        const aliveLeft = enemies.filter((e) => e.hp > 0).length;
        if (aliveLeft === 0) showBanner(`VICTORY! +${reward} COINS`, '#38ef7d', 2.4);
      }
    } else {
      if (selectedMode === 'public_ffa') {
        showBanner('KO! RESPAWNING...', '#ff2a54', 2.4);
        setTimeout(() => {
          if (!inLobby && selectedMode === 'public_ffa') {
            player.hp = player.maxHp;
            player.stunTimer = 0; player.knockdownTimer = 0; player.guardBrokenTimer = 0;
            const a = Math.random() * Math.PI * 2;
            player.root.position.set(Math.cos(a) * 10, 0, Math.sin(a) * 10);
            showBanner('RESPAWNED!', '#38ef7d', 0.9);
          }
        }, 2500);
      } else {
        showBanner('DEFEATED', '#ff2a54', 2.4);
      }
    }
  }
  return true;
}

function updateMoveExecution(attacker, target, dt) {
  if (attacker.pendingDelayedHit) {
    attacker.pendingDelayedHit.timer -= dt;
    if (attacker.pendingDelayedHit.timer <= 0) {
      const isBF = attacker.pendingDelayedHit.isBlackFlash;
      const tgt = attacker.pendingDelayedHit.target;
      attacker.pendingDelayedHit = null;
      applyHit(
        attacker, tgt,
        isBF ? DIVERGENT_FIST_STATS.damageHit2 + DIVERGENT_FIST_STATS.blackFlashBonusDamage : DIVERGENT_FIST_STATS.damageHit2,
        isBF ? DIVERGENT_FIST_STATS.blackFlashKnockback : DIVERGENT_FIST_STATS.knockbackHit2,
        DIVERGENT_FIST_STATS.stunHit2,
        isBF ? 'BLACK_FLASH' : 'DELAYED',
        { knockdown: true }
      );
    }
  }

  const m = attacker.activeMove;
  if (!m) { if (attacker === player) elBfBar.classList.remove('active'); return; }

  m.elapsed += dt;
  const dist = target ? attacker.root.position.distanceTo(target.root.position) : 999;

  if (m.type === 'M1') {
    if (!m.hitDone && m.elapsed >= m.hitTime) {
      m.hitDone = true;
      vfx.spawnM1Aura(attacker.root.position, attacker.getForward(), m.step, getAuraColor(attacker));
      if (attacker === player) mp.broadcast({ type: 'ACTION', action: 'M1', step: m.step });
      if (dist <= m.range) applyHit(attacker, target, m.damage, m.knockback, m.stun, m.step === 4 ? 'DELAYED' : 'PRIMARY', { knockdown: m.knockdown });
    }
  } else if (m.type === 'CURSED_STRIKES') {
    if (m.hitsDone < m.hitTimes.length && m.elapsed >= m.hitTimes[m.hitsDone]) {
      m.hitsDone++;
      const fwd = attacker.getForward();
      const lunge = m.lungeSpeed || 10; attacker.vel.x = fwd.x * lunge; attacker.vel.z = fwd.z * lunge;
      if (attacker.characterId === 'sukuna') {
        vfx.spawnDismantleNet(attacker.root.position, fwd, 0xff003c);
      } else if (attacker.characterId === 'gono') {
        vfx.spawnGonoLimitlessRush(attacker.root.position, fwd, m.hitsDone);
      } else {
        vfx.spawnCursedStrikesHit(attacker.root.position, fwd, m.hitsDone, getAuraColor(attacker));
      }
      if (dist <= m.range) applyHit(attacker, target, m.damage, m.hitsDone === 3 ? 14 : 3.5, 0.45, m.hitsDone === 3 ? 'DELAYED' : 'PRIMARY', { knockdown: m.hitsDone === 3 });
    }
  } else if (m.type === 'CRUSHING_BLOW') {
    if (!m.hitDone && m.elapsed >= m.hitTime) {
      m.hitDone = true;
      if (attacker.characterId === 'sukuna') {
        vfx.spawnSukunaFuga(attacker.root.position, attacker.getForward());
        flashVignette('rgba(255, 95, 0, 0.78)', 280);
      } else if (attacker.characterId === 'gono') {
        vfx.spawnGonoVoidBurst(attacker.root.position, attacker.getForward());
        flashVignette('rgba(168, 85, 247, 0.85)', 320);
      } else {
        vfx.spawnCrushingBlowSlam(attacker.root.position, getAuraColor(attacker));
      }
      if (dist <= m.range) applyHit(attacker, target, m.damage, m.knockback, 0.85, 'DELAYED', { guardBreak: true, knockdown: true });
    }
  } else if (m.type === 'DIVERGENT_FIST') {
    const s = DIVERGENT_FIST_STATS;
    if (m.elapsed >= s.windupDuration && !m.hitDone) {
      m.hitDone = true;
      const fwd = attacker.getForward();
      attacker.vel.x = fwd.x * s.lungeSpeed; attacker.vel.z = fwd.z * s.lungeSpeed;
      if (dist <= s.range) {
        const landed = applyHit(attacker, target, s.damageHit1, s.knockbackHit1, s.stunHit1, 'PRIMARY');
        if (landed) attacker.pendingDelayedHit = { timer: s.delayedImpactOffset, isBlackFlash: false, target };
      }
    }
    const afterHit = m.elapsed - s.windupDuration;
    if (attacker === player && m.hitDone && attacker.pendingDelayedHit) {
      if (afterHit >= s.blackFlashWindowStart && afterHit <= s.blackFlashWindowEnd && !m.bfTriggered) {
        m.bfWindowOpen = true; elBfBar.classList.add('active');
        const ratio = 1 - (afterHit - s.blackFlashWindowStart) / (s.blackFlashWindowEnd - s.blackFlashWindowStart);
        elBfCursor.style.transform = `scaleX(${Math.max(0, ratio)})`;
      } else {
        m.bfWindowOpen = false; elBfBar.classList.remove('active');
      }
      if (m.bfTriggered && attacker.pendingDelayedHit) attacker.pendingDelayedHit.isBlackFlash = true;
    }
  }

  if (m.elapsed >= m.duration) {
    if (m.selfStun > 0 && attacker.hp > 0) {
      attacker.stunTimer = Math.max(attacker.stunTimer, m.selfStun);
    }
    attacker.activeMove = null;
    if (attacker === player) elBfBar.classList.remove('active');
  }
}

// Escalating 5-Grade Curse AI + Skills + VFX
function updateEnemyAI(e, dt) {
  if (e.hp <= 0) {
    if (e.respawnTimer > 0) {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0 && e.meta.homePos) {
        e.hp = e.maxHp;
        e.root.position.copy(e.meta.homePos);
        e.stunTimer = 0; e.knockdownTimer = 0; e.guardBrokenTimer = 0;
      }
    }
    return new THREE.Vector3();
  }
  if (player.hp <= 0) return new THREE.Vector3();

  const toP = player.root.position.clone().sub(e.root.position).setY(0);
  const dist = toP.length();
  const dir = dist > 0.01 ? toP.clone().normalize() : new THREE.Vector3(0, 0, 1);

  // In Cursed Cave, only aggro curses in your nearby chamber (within 22 units)
  if (selectedMode === 'cave' && dist > 22) {
    return new THREE.Vector3();
  }

  const grade = e.meta.gradeLevel || 3;
  const glow = e.meta.glowHex || 0xff1e42;

  e._aiTimer = (e._aiTimer || 0) - dt;
  if (e._aiTimer <= 0) {
    // Higher grades react faster!
    e._aiTimer = Math.max(0.18, 0.55 - grade * 0.07) + Math.random() * 0.2;
    e.blocking = false;

    if (dist > (grade === 5 ? 4.4 : 3.3)) {
      e._aiMove = dir.clone();

      // Grade 3+: Dash Gap-Closer
      if (grade >= 3 && dist > 6.5 && Math.random() < 0.25) {
        e.startDash(dir);
        vfx.spawnDashCone(e.root.position, dir, glow);
      }
      // Grade 2+: Ranged Cursed Energy Orb
      if (grade >= 2 && dist > 6.0 && dist < 16 && Math.random() < 0.22 + grade * 0.05) {
        vfx.spawnCursedOrb(e.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), dir, glow, grade === 5 ? 0.9 : 0.55);
        if (dist < 11) applyHit(e, player, e.meta.dmg || 10, 7, 0.35, 'PRIMARY');
      }
      // Grade 1+: Crimson Slash Volley
      if (grade >= 4 && dist > 5.0 && Math.random() < 0.28) {
        vfx.spawnSlash(e.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), dir, glow);
      }
    } else {
      e._aiMove = new THREE.Vector3();
      e.facingAngle = Math.atan2(dir.x, dir.z);
      const roll = Math.random();

      if (grade === 5 && roll < 0.22) {
        // Special Grade Boss: Abyssal Domain Pulse AoE!
        vfx.spawnDomainPulse(e.root.position, 0xff003c);
        showBanner('SPECIAL GRADE DOMAIN PULSE!', '#ff003c', 0.9);
        applyHit(e, player, 24, 18, 0.9, 'DELAYED', { guardBreak: true, knockdown: true });
      } else if (grade >= 4 && roll < 0.45) {
        // Grade 1+ Guard-Breaking Crushing Blow
        e.startSkill(2);
      } else if (grade >= 2 && roll < 0.68) {
        // Grade 2+ Multi-hit Flurry
        e.startSkill(1);
        vfx.spawnSlash(e.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), dir, glow);
      } else {
        // Basic M1 Attack (Grade 4 mostly uses this)
        e.startM1();
      }
    }
  }
  return e._aiMove || new THREE.Vector3();
}

function updateHUD() {
  elPlayerHp.style.width = `${(player.hp / player.maxHp) * 100}%`;
  elPlayerHpText.textContent = Math.ceil(player.hp);
  elPlayerUlt.style.width = `${player.awakened ? (player.awakenTimer / 14) * 100 : player.ult}%`;
  elSlotUlt.classList.toggle('ult-ready', player.ult >= 100 && !player.awakened);
  elPlayerStun.classList.toggle('active', player.isStunned());
  elHudCoins.textContent = coins;

  if (selectedMode === 'cave') {
    const z = caveMap.getZoneForZ(player.root.position.z);
    if (z.id !== currentCaveZoneId) {
      currentCaveZoneId = z.id;
      elCaveZonePill.textContent = z.name;
      elCaveZonePill.style.borderColor = z.color;
      elCaveZonePill.style.color = z.color;
      showBanner(z.name, z.color, 1.3);
    }
  }

  const target = getNearestEnemy();
  if (target) {
    elEnemyName.textContent = target.meta.label || target.characterId.toUpperCase();
    elEnemyHp.style.width = `${(target.hp / target.maxHp) * 100}%`;
    elEnemyHpText.textContent = Math.ceil(target.hp);
  } else if (selectedMode === 'public_ffa') {
    elEnemyName.textContent = `ONLINE: ${remotePlayers.size + 1} PLAYER${remotePlayers.size > 0 ? 'S' : ''}`;
    elEnemyHp.style.width = '100%';
    elEnemyHpText.textContent = '';
  }

  [1, 2, 3, 4].forEach((slot) => {
    const cd = player.cooldowns[slot];
    const el = document.getElementById(`cd-${slot}`);
    if (cd > 0.05) { el.classList.add('cooling'); el.textContent = cd.toFixed(1); }
    else { el.classList.remove('cooling'); el.textContent = ''; }
  });

  if (comboHits > 0) {
    elCombo.textContent = `${comboHits} HIT${comboHits > 1 ? 'S' : ''}`;
    elCombo.classList.add('active');
  } else {
    elCombo.classList.remove('active');
  }
}

// ==================== MAIN LOOP ====================
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  if (bannerTimer > 0) {
    bannerTimer -= rawDt;
    if (bannerTimer <= 0) elBanner.classList.remove('show');
  }

  if (inLobby) {
    remotePlayers.forEach((rp) => { rp.root.visible = false; });
    player.root.position.set(0, 0.16, 0);
    player.facingAngle = lobbyRotY;
    player.update(rawDt, new THREE.Vector3(), activeMap.bounds, timeSec);
    camera.position.set(0.3, 2.05, 4.15);
    lighting.update(rawDt);
    camera.lookAt(0, 1.35, 0);
    lighting.render();
    return;
  }

  if (comboTimer > 0) {
    comboTimer -= rawDt;
    if (comboTimer <= 0) comboHits = 0;
  }

  if (hitstopTimer > 0) {
    hitstopTimer -= rawDt;
    lighting.render();
    return;
  }

  const moveInput = getMoveInput();
  const target = getNearestEnemy();

  if (player.activeMove && target && target.hp > 0 && player.root.position.distanceTo(target.root.position) < 8) {
    const toE = target.root.position.clone().sub(player.root.position);
    player.facingAngle = Math.atan2(toE.x, toE.z);
  }

  player.update(rawDt, moveInput, activeMap.bounds, timeSec);

  // True Roblox Shift Lock: character always faces forward with the camera!
  if (shiftLock && player.hp > 0 && !player.isStunned()) {
    player.facingAngle = camYaw + Math.PI;
    player.root.rotation.y = player.facingAngle;
  }

  updateMoveExecution(player, target, rawDt);

  for (const e of enemies) {
    const aiDir = updateEnemyAI(e, rawDt);
    e.update(rawDt, aiDir, activeMap.bounds, timeSec);
    updateMoveExecution(e, player, rawDt);
  }

  vfx.update(rawDt);
  lighting.update(rawDt);
  if (activeMap.updateDebris) activeMap.updateDebris(rawDt);

  // Sprint footstep dust puffs
  const pSpeed = Math.hypot(player.vel.x, player.vel.z);
  if (pSpeed > 5.0 && player.posY <= 0.05 && (!window._lastStepDust || now - window._lastStepDust > 190)) {
    window._lastStepDust = now;
    vfx.spawnFootstepDust(player.root.position);
  }

  const camDist = shiftLock ? 7.0 : 8.4;
  const horizDist = Math.cos(camPitch) * camDist;
  // Over-the-shoulder right offset when Shift Lock is active
  const shoulderOffset = shiftLock ? 1.15 : 0.0;
  const rightX = Math.cos(camYaw) * shoulderOffset;
  const rightZ = -Math.sin(camYaw) * shoulderOffset;

  const camTarget = new THREE.Vector3(
    player.root.position.x + Math.sin(camYaw) * horizDist + rightX,
    player.root.position.y + 1.9 + Math.sin(camPitch) * camDist,
    player.root.position.z + Math.cos(camYaw) * horizDist + rightZ
  );
  camera.position.lerp(camTarget, Math.min(1, rawDt * 14.0));

  if (shakeAmount > 0.01) {
    camera.position.x += (Math.random() - 0.5) * shakeAmount;
    camera.position.y += (Math.random() - 0.5) * shakeAmount;
    shakeAmount *= Math.pow(0.002, rawDt);
  }

  // Dynamic JJS Camera FOV Kick
  if (fovKick > 0.05) {
    fovKick *= Math.pow(0.0008, rawDt);
  } else {
    fovKick = 0;
  }
  const targetFov = 50 + fovKick;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * 18));
    camera.updateProjectionMatrix();
  }

  camera.lookAt(player.root.position.x + rightX, 1.62 + player.posY * 0.6, player.root.position.z + rightZ);
  if (mp.connected && (!window._lastMpSync || now - window._lastMpSync > 65)) {
    window._lastMpSync = now;
    mp.broadcast({
      type: 'STATE',
      char: selectedChar,
      x: player.root.position.x,
      y: player.root.position.y,
      z: player.root.position.z,
      rotY: player.facingAngle,
      hp: player.hp,
      blocking: player.blocking,
      kd: player.knockdownTimer > 0
    });
  }

  updateHUD();
  lighting.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  lighting.resize(w, h);
});

requestAnimationFrame(animate);
