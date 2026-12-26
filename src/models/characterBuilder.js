import * as THREE from 'three';
import { createRobloxFaceTexture, createRobloxTorsoTexture } from '../engine/textures.js';
import { getGuardHexTexture } from '../engine/vfxTextures.js';

const outlineMat = new THREE.MeshBasicMaterial({
  color: 0x070910,
  side: THREE.BackSide
});

function addOutline(mesh, thickness = 1.055) {
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.name = 'outline';
  outline.scale.setScalar(thickness);
  mesh.add(outline);
}

// Custom GLSL Fresnel Cursed-Energy Aura Shader
function createFresnelAuraMaterial(colorHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 2.2);
        float wave = 0.65 + 0.35 * sin(vPos.y * 8.0 - uTime * 10.0);
        gl_FragColor = vec4(uColor * 2.1, fresnel * wave * uOpacity);
      }
    `
  });
}

function createRobloxHeadGeometry(radius = 0.28, height = 0.50) {
  const pts = [];
  const halfH = height / 2;
  const bevel = 0.085;
  pts.push(new THREE.Vector2(0.001, -halfH));
  pts.push(new THREE.Vector2(radius - bevel, -halfH));
  pts.push(new THREE.Vector2(radius - bevel * 0.3, -halfH + bevel * 0.25));
  pts.push(new THREE.Vector2(radius, -halfH + bevel));
  pts.push(new THREE.Vector2(radius, halfH - bevel));
  pts.push(new THREE.Vector2(radius - bevel * 0.3, halfH - bevel * 0.25));
  pts.push(new THREE.Vector2(radius - bevel, halfH));
  pts.push(new THREE.Vector2(0.001, halfH));

  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createGuardShield(colorHex) {
  const guardShield = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 1.78),
    new THREE.MeshBasicMaterial({
      map: getGuardHexTexture(),
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  guardShield.name = 'guardShield';
  guardShield.position.set(0, 0.52, 0.72);
  guardShield.visible = false;
  return guardShield;
}

function createStunHalo() {
  const stunHalo = new THREE.Group();
  stunHalo.position.y = 0.85;
  stunHalo.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe600 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), starMat);
    star.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
    stunHalo.add(star);
  }
  return stunHalo;
}

export function buildCharacterModel(characterId = 'yuji') {
  if (characterId.startsWith('curse_')) {
    return buildCurseModel(characterId);
  }

  const isSukuna = characterId === 'sukuna';
  const isGono = characterId === 'gono';
  const auraHex = isSukuna ? 0xff1e42 : (isGono ? 0xa855f7 : 0x00f0ff);
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5ccb0, roughness: 0.42 });
  const torsoFrontTex = createRobloxTorsoTexture(characterId);
  const jacketBaseMat = new THREE.MeshStandardMaterial({ color: isSukuna ? 0xebe6df : (isGono ? 0x1e1035 : 0x171d2e), roughness: 0.48 });
  const torsoMats = [
    jacketBaseMat, jacketBaseMat, jacketBaseMat, jacketBaseMat,
    new THREE.MeshStandardMaterial({ map: torsoFrontTex, roughness: 0.48 }),
    jacketBaseMat
  ];
  const accentMat = new THREE.MeshStandardMaterial({ color: isSukuna ? 0x14141a : 0xcf273b, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isSukuna ? 0x1a1a22 : 0x141926, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: isSukuna ? 0x26211e : 0xd42638, roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isSukuna ? 0xf29ca8 : (isGono ? 0xe9d5ff : 0xff9eb0), roughness: 0.42 });
  const undercutMat = new THREE.MeshStandardMaterial({ color: 0x16161c, roughness: 0.6 });

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.46), torsoMats);
  chest.position.y = 0.46;
  chest.castShadow = true; chest.receiveShadow = true;
  addOutline(chest, 1.045);
  torso.add(chest);

  // Fresnel Cursed-Energy Aura Shell around torso
  const auraShellMat = createFresnelAuraMaterial(auraHex);
  const auraShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.15, 8, 16), auraShellMat);
  auraShell.name = 'auraShell';
  auraShell.position.y = 0.52;
  torso.add(auraShell);

  if (!isSukuna) {
    const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.14, 0.50), accentMat);
    hoodCollar.position.set(0, 0.94, -0.02);
    torso.add(hoodCollar);
    const backHood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.22), accentMat);
    backHood.position.set(0, 0.78, -0.32);
    torso.add(backHood);
  }

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.92;
  torso.add(headGroup);

  const faceTex = createRobloxFaceTexture(characterId);
  const headMesh = new THREE.Mesh(
    createRobloxHeadGeometry(0.28, 0.50),
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.42 })
  );
  headMesh.position.y = 0.27;
  headMesh.castShadow = true;
  addOutline(headMesh, 1.055);
  headGroup.add(headMesh);

  const hairGroup = new THREE.Group();
  hairGroup.position.y = 0.47;
  headGroup.add(hairGroup);

  const underCap = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.285, 0.20, 16), undercutMat);
  underCap.position.y = -0.08;
  hairGroup.add(underCap);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.305, 14, 10), hairMat);
  hairCrown.scale.set(1.04, 0.72, 1.04);
  hairCrown.position.y = 0.04;
  hairGroup.add(hairCrown);

  const spikeCount = isSukuna ? 12 : 14;
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 5), hairMat);
    spike.position.set(Math.cos(angle) * 0.20, isSukuna ? 0.14 : 0.05, Math.sin(angle) * 0.20);
    spike.rotation.z = -Math.cos(angle) * (isSukuna ? 0.35 : 0.8);
    spike.rotation.x = Math.sin(angle) * (isSukuna ? -0.45 : 0.7);
    hairGroup.add(spike);
  }

  const stunHalo = createStunHalo();
  headGroup.add(stunHalo);

  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.70, 0.82, 0);
    torso.add(shoulder);
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.44), jacketBaseMat);
    upperArm.position.y = -0.14; upperArm.castShadow = true;
    addOutline(upperArm, 1.05);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.38;
    shoulder.add(elbow);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.44), isSukuna ? skinMat : jacketBaseMat);
    forearm.position.y = -0.16; forearm.castShadow = true;
    addOutline(forearm, 1.05);
    elbow.add(forearm);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.44), skinMat);
    hand.position.y = -0.40; hand.castShadow = true;
    elbow.add(hand);

    const ceGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.30, 14, 12),
      new THREE.MeshBasicMaterial({
        color: auraHex,
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    ceGlow.name = 'ceGlow';
    ceGlow.position.y = -0.40;
    elbow.add(ceGlow);
    return { shoulder, elbow, hand, ceGlow };
  };

  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.235, 0, 0);
    hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.44), pantsMat);
    thigh.position.y = -0.24; thigh.castShadow = true;
    addOutline(thigh, 1.05);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.48;
    hip.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.30, 0.44), pantsMat);
    shin.position.y = -0.15; shin.castShadow = true;
    addOutline(shin, 1.05);
    knee.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.46), shoeMat);
    foot.position.y = -0.38; foot.castShadow = true;
    knee.add(foot);
    return { hip, knee, foot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 1.25, 28),
    new THREE.MeshBasicMaterial({
      color: auraHex,
      side: THREE.DoubleSide, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.name = 'auraRing';
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const guardShield = createGuardShield(auraHex);
  torso.add(guardShield);

  return {
    root,
    rig: { hips, torso, head: headGroup, stunHalo, guardShield, auraShell, leftArm, rightArm, leftLeg, rightLeg, auraRing }
  };
}

// Escalating 5-Grade Cursed Spirit 3D Models with Anime Outlines & Fresnel Aura Shells
function buildCurseModel(curseId) {
  const configs = {
    curse_g4: { body: 0x2d4a3e, glow: 0x4ade80, scale: 0.88, horns: false, aura: false, shellOp: 0.18 },
    curse_g3: { body: 0x1e3a5f, glow: 0x38bdf8, scale: 1.0,  horns: false, aura: false, shellOp: 0.28 },
    curse_g2: { body: 0x3b1f5e, glow: 0xc084fc, scale: 1.14, horns: true,  aura: false, shellOp: 0.40 },
    curse_g1: { body: 0x5c1824, glow: 0xff5722, scale: 1.28, horns: true,  aura: true,  shellOp: 0.58 },
    curse_sg: { body: 0x120612, glow: 0xff003c, scale: 1.65, horns: true,  aura: true,  shellOp: 0.85 }
  };
  const cfg = configs[curseId] || configs.curse_g4;
  const root = new THREE.Group();
  root.scale.setScalar(cfg.scale);

  const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.body, roughness: 0.55, metalness: 0.18 });
  const glowMat = new THREE.MeshBasicMaterial({ color: cfg.glow });

  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.52), bodyMat);
  chest.position.y = 0.48; chest.castShadow = true;
  addOutline(chest, 1.05);
  torso.add(chest);

  const auraShellMat = createFresnelAuraMaterial(cfg.glow);
  auraShellMat.uniforms.uOpacity.value = cfg.shellOp;
  const auraShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.80, 1.2, 8, 16), auraShellMat);
  auraShell.name = 'auraShell';
  auraShell.position.y = 0.52;
  torso.add(auraShell);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), glowMat);
  core.position.set(0, 0.52, 0.28);
  torso.add(core);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.96;
  torso.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.54), bodyMat);
  headMesh.position.y = 0.28; headMesh.castShadow = true;
  addOutline(headMesh, 1.06);
  headGroup.add(headMesh);

  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.06), glowMat);
    eye.position.set(ex, 0.32, 0.27);
    headGroup.add(eye);
  });

  if (cfg.horns) {
    [-0.22, 0.22].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.50, 5), glowMat);
      horn.position.set(hx, 0.68, 0);
      horn.rotation.z = hx < 0 ? 0.35 : -0.35;
      headGroup.add(horn);
    });
  }

  const stunHalo = createStunHalo();
  headGroup.add(stunHalo);

  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.72, 0.84, 0);
    torso.add(shoulder);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.50, 0.42), bodyMat);
    upper.position.y = -0.16; upper.castShadow = true;
    addOutline(upper, 1.05);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.40;
    shoulder.add(elbow);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.38), bodyMat);
    lower.position.y = -0.22; lower.castShadow = true;
    addOutline(lower, 1.05);
    elbow.add(lower);

    const ceGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ceGlow.name = 'ceGlow';
    ceGlow.position.y = -0.44;
    elbow.add(ceGlow);
    return { shoulder, elbow, hand: lower, ceGlow };
  };

  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.24, 0, 0);
    hips.add(hip);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), bodyMat);
    thigh.position.y = -0.24; addOutline(thigh, 1.05); hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.48; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.46, 0.40), bodyMat);
    shin.position.y = -0.23; addOutline(shin, 1.05); knee.add(shin);
    return { hip, knee, foot: shin };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.25, 28),
    new THREE.MeshBasicMaterial({
      color: cfg.glow, side: THREE.DoubleSide, transparent: true,
      opacity: cfg.aura ? 0.65 : 0, blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.name = 'auraRing';
  auraRing.position.y = 0.05;
  root.add(auraRing);

  const guardShield = createGuardShield(cfg.glow);
  torso.add(guardShield);

  return {
    root,
    rig: { hips, torso, head: headGroup, stunHalo, guardShield, auraShell, leftArm, rightArm, leftLeg, rightLeg, auraRing }
  };
}
