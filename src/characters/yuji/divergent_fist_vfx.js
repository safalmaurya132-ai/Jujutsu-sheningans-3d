import * as THREE from 'three';
import {
  getSlashRibbonTexture,
  getHitFlareTexture,
  getSmokePuffTexture,
  getGroundCrackTexture
} from '../../engine/vfxTextures.js';

// ==================== CUSTOM GLSL ANIME ENERGY SHADERS ====================
function createShockwaveRing(colorHex, innerR = 0.3, outerR = 1.2) {
  const geo = new THREE.RingGeometry(innerR, outerR, 40);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 1.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float dist = length(p) * 2.0;
        float ang = atan(p.y, p.x);
        float jag = 0.06 * sin(ang * 14.0 + uTime * 18.0) + 0.04 * cos(ang * 23.0 - uTime * 12.0);
        float d = dist + jag;
        float edge = smoothstep(0.32, 0.82, d) * (1.0 - smoothstep(0.84, 1.0, d));
        float core = smoothstep(0.68, 0.84, d) * (1.0 - smoothstep(0.84, 0.92, d));
        vec3 col = mix(uColor * 1.25, vec3(0.85, 0.9, 1.0) * 1.45, core * 0.75);
        gl_FragColor = vec4(col, edge * uOpacity);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

// Swirling GLSL Plasma / Flame / Cursed-Energy Shader (used for Pillars, Domes, Fuga, Black Flash)
function createPlasmaShaderMaterial(colorInnerHex, colorOuterHex, speed = 8.0, additive = true) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColorInner: { value: new THREE.Color(colorInnerHex) },
      uColorOuter: { value: new THREE.Color(colorOuterHex) },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uSpeed: { value: speed }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorInner;
      uniform vec3 uColorOuter;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 uv1 = vec2(vUv.x * 6.0 + uTime * 0.8, vUv.y * 5.0 - uTime * uSpeed * 0.35);
        vec2 uv2 = vec2(vUv.x * 11.0 - uTime * 1.4, vUv.y * 9.0 - uTime * uSpeed * 0.55);
        float n = noise(uv1) * 0.65 + noise(uv2) * 0.35;
        float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.6);
        float edgeFade = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.80, 1.0, vUv.y));
        float energy = smoothstep(0.28, 0.85, n + fresnel * 0.55);
        vec3 col = mix(uColorOuter * 1.2, uColorInner * 1.55, smoothstep(0.55, 0.92, n + fresnel * 0.3));
        gl_FragColor = vec4(col, energy * edgeFade * uOpacity);
      }
    `
  });
}

// True 3D Branched Jagged Anime Lightning Bolt (TubeGeometry + optional fork)
function create3DLightningBolt(origin, length = 4.0, colorHex = 0x00e5ff, isBlackCore = false, thickness = 0.06) {
  const group = new THREE.Group();
  const dir = new THREE.Vector3(
    (Math.random() - 0.5) * 2,
    (Math.random() - 0.22) * 1.9,
    (Math.random() - 0.5) * 2
  ).normalize();

  const pts = [];
  const segs = 8;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = origin.clone().addScaledVector(dir, t * length);
    if (i > 0 && i < segs) {
      const jitter = 0.85 * Math.sin(t * Math.PI);
      p.x += (Math.random() - 0.5) * jitter;
      p.y += (Math.random() - 0.5) * jitter;
      p.z += (Math.random() - 0.5) * jitter;
    }
    pts.push(p);
  }

  const mat = new THREE.MeshBasicMaterial({
    color: isBlackCore ? 0x040008 : colorHex,
    transparent: true,
    opacity: 1.0,
    blending: isBlackCore ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false
  });

  const mainCurve = new THREE.CatmullRomCurve3(pts);
  const mainMesh = new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 14, isBlackCore ? thickness * 1.45 : thickness, 5, false), mat);
  group.add(mainMesh);

  // Add a jagged side branch fork mid-bolt!
  const midPt = pts[Math.floor(segs * 0.45)];
  const forkDir = dir.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5)).normalize();
  const forkPts = [
    midPt.clone(),
    midPt.clone().addScaledVector(forkDir, length * 0.25).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)),
    midPt.clone().addScaledVector(forkDir, length * 0.52)
  ];
  const forkMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(forkPts), 6, thickness * 0.65, 4, false), mat);
  group.add(forkMesh);

  group.userData.sharedMat = mat;
  return group;
}

export class DivergentFistVFX {
  constructor(scene) {
    this.scene = scene;
    this.effects = [];
  }


  // Gyroscopic 3D Orbiting Energy Rings (locks onto skill impacts & awakenings)
  spawnOrbitingRings(position, colorHex = 0x00f0ff, count = 3, baseRadius = 1.6, maxLife = 0.55) {
    for (let i = 0; i < count; i++) {
      const ring = createShockwaveRing(colorHex, baseRadius * 0.78, baseRadius);
      ring.position.copy(position);
      ring.rotation.set(
        (Math.random() - 0.5) * Math.PI,
        (Math.random() - 0.5) * Math.PI,
        (Math.random() - 0.5) * Math.PI
      );
      this.scene.add(ring);
      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      this.effects.push({
        mesh: ring, life: 0, maxLife: maxLife + i * 0.08,
        update: (dt, p) => {
          ring.rotation.x += rotVel.x * dt;
          ring.rotation.y += rotVel.y * dt;
          ring.rotation.z += rotVel.z * dt;
          ring.scale.setScalar(1 + p * 2.6);
          ring.material.uniforms.uTime.value += dt;
          ring.material.uniforms.uOpacity.value = 1 - p;
        }
      });
    }
  }

  // Ground-projected Rotating Cursed Rune Circle
  spawnRuneCircle(position, colorHex = 0xa855f7, radius = 4.2, maxLife = 0.75) {
    const group = new THREE.Group();
    group.position.set(position.x, 0.09, position.z);
    group.rotation.x = -Math.PI / 2;

    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.62,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const outer = new THREE.Mesh(new THREE.RingGeometry(radius * 0.88, radius, 48), ringMat);
    const inner = new THREE.Mesh(new THREE.RingGeometry(radius * 0.52, radius * 0.58, 36), ringMat);
    group.add(outer, inner);

    // 6-point star / sigil spokes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.85, 0.14), ringMat);
      spoke.rotation.z = a;
      group.add(spoke);
    }

    this.scene.add(group);
    this.effects.push({
      mesh: group, life: 0, maxLife,
      update: (dt, p) => {
        group.rotation.z += dt * 4.5;
        group.scale.setScalar(0.65 + p * 0.65);
        ringMat.opacity = 0.9 * (1 - p);
      }
    });
  }

  // Vertical Sky-Beam / Judgment Strike Column
  spawnSkyBeam(position, colorHex = 0x00f0ff, coreHex = 0xffffff, width = 1.4, height = 34, maxLife = 0.45) {
    const mat = createPlasmaShaderMaterial(coreHex, colorHex, 18.0, true);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.55, width, height, 20, 1, true), mat);
    beam.position.set(position.x, position.y + height * 0.5, position.z);
    this.scene.add(beam);
    this.effects.push({
      mesh: beam, life: 0, maxLife,
      update: (dt, p) => {
        beam.rotation.y += dt * 10;
        beam.scale.set(1 + p * 1.35, 1, 1 + p * 1.35);
        mat.uniforms.uTime.value += dt;
        mat.uniforms.uOpacity.value = 1 - p;
      }
    });
  }

  // Floating 3D Anime Damage Pop-Up Numbers
  spawnDamageNumber(position, amount, mode = 'PRIMARY') {
    const isBF = mode === 'BLACK_FLASH';
    const isGold = mode === 'GUARD_BREAK';
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');

    const text = isBF ? `${Math.round(amount)}!!` : `${Math.round(amount)}`;
    ctx.font = isBF ? '900 84px sans-serif' : '900 66px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#05070d';
    ctx.strokeText(text, 128, 64);

    ctx.fillStyle = isBF ? '#ff003c' : (isGold ? '#ffd000' : (mode === 'DELAYED' ? '#38bdf8' : '#ffffff'));
    ctx.fillText(text, 128, 64);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1.0, depthWrite: false, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(position).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.0 + Math.random() * 0.4, (Math.random() - 0.5) * 0.9));
    const baseScale = isBF ? 2.6 : 1.55;
    sp.scale.set(baseScale * 1.8, baseScale * 0.9, 1);
    this.scene.add(sp);

    this.effects.push({
      mesh: sp, life: 0, maxLife: isBF ? 0.95 : 0.65,
      update: (dt, p) => {
        sp.position.y += dt * (isBF ? 2.4 : 1.9) * (1 - p * 0.5);
        const pop = p < 0.15 ? (0.8 + (p / 0.15) * 0.4) : 1.2;
        sp.scale.set(baseScale * 1.8 * pop, baseScale * 0.9 * pop, 1);
        mat.opacity = p > 0.55 ? (1 - (p - 0.55) / 0.45) : 1.0;
      }
    });
  }

  spawnFootstepDust(position) {
    const mat = new THREE.SpriteMaterial({
      map: getSmokePuffTexture(), color: 0xe2e8f0, transparent: true, opacity: 0.42, depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(position.x + (Math.random() - 0.5) * 0.4, 0.22, position.z + (Math.random() - 0.5) * 0.4);
    sp.scale.setScalar(0.55);
    this.scene.add(sp);
    this.effects.push({
      mesh: sp, life: 0, maxLife: 0.32,
      update: (dt, p) => { sp.position.y += dt * 0.9; sp.scale.setScalar(0.55 + p * 0.65); mat.opacity = 0.42 * (1 - p); }
    });
  }

  spawnDynamicLight(position, colorHex = 0x00f0ff, intensity = 16, distance = 20, maxLife = 0.30) {
    const pt = new THREE.PointLight(colorHex, intensity, distance, 1.5);
    pt.position.copy(position).add(new THREE.Vector3(0, 1.5, 0));
    this.scene.add(pt);
    this.effects.push({
      mesh: pt, life: 0, maxLife,
      update: (dt, p) => { pt.intensity = intensity * (1 - p); }
    });
  }

  spawnAuraWisp(position, colorHex = 0x00f0ff) {
    const mat = new THREE.SpriteMaterial({
      map: getHitFlareTexture(), color: colorHex, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const a = Math.random() * Math.PI * 2;
    const r = 0.35 + Math.random() * 0.55;
    sp.position.set(position.x + Math.cos(a) * r, position.y + 0.3 + Math.random() * 0.7, position.z + Math.sin(a) * r);
    const baseScale = 0.58 + Math.random() * 0.45;
    sp.scale.setScalar(baseScale);
    this.scene.add(sp);
    this.effects.push({
      mesh: sp, life: 0, maxLife: 0.42 + Math.random() * 0.2,
      update: (dt, p) => { sp.position.y += dt * 3.4; sp.scale.setScalar(baseScale * (1 - p * 0.75)); mat.opacity = 0.82 * (1 - p); }
    });
  }

  spawnSparkBurst(position, count = 14, colorHex = 0x00f6ff, speed = 15, life = 0.32, blackCoreRatio = 0) {
    for (let i = 0; i < count; i++) {
      const isBlack = blackCoreRatio > 0 && Math.random() < blackCoreRatio;
      const len = 0.75 + Math.random() * 1.25;
      const mat = new THREE.MeshBasicMaterial({
        color: isBlack ? 0x050008 : (i % 4 === 0 ? 0xffffff : colorHex),
        transparent: true, opacity: 1.0,
        blending: isBlack ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false
      });
      const spark = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, len), mat);
      spark.position.copy(position);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2, (Math.random() - 0.1) * 1.7, (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed * (0.65 + Math.random() * 0.7));
      spark.lookAt(position.clone().add(vel));
      this.scene.add(spark);
      this.effects.push({
        mesh: spark, life: 0, maxLife: life * (0.75 + Math.random() * 0.45),
        update: (dt, p) => {
          vel.y -= 14 * dt;
          spark.position.addScaledVector(vel, dt * (1 - p * 0.45));
          spark.lookAt(spark.position.clone().add(vel));
          mat.opacity = 1 - p;
        }
      });
    }
  }

  spawnSmokeRing(position, count = 7, spread = 4.5, size = 0.95, tint = 0xe2e8f0) {
    const tex = getSmokePuffTexture();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, color: tint, transparent: true, opacity: 0.78, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      sp.position.set(position.x + Math.cos(a) * 0.35, position.y + 0.35, position.z + Math.sin(a) * 0.35);
      sp.scale.setScalar(size);
      this.scene.add(sp);
      const vel = new THREE.Vector3(Math.cos(a) * spread, 1.0 + Math.random() * 1.6, Math.sin(a) * spread);
      this.effects.push({
        mesh: sp, life: 0, maxLife: 0.52 + Math.random() * 0.22,
        update: (dt, p) => {
          sp.position.addScaledVector(vel, dt * (1 - p * 0.75));
          sp.scale.setScalar(size * (1 + p * 1.8));
          mat.opacity = 0.78 * (1 - p);
        }
      });
    }
  }

  spawnHitFlare(position, colorHex = 0x00f6ff, size = 2.6, life = 0.16) {
    const tex = getHitFlareTexture();
    const outerMat = new THREE.SpriteMaterial({
      map: tex, color: colorHex, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const outer = new THREE.Sprite(outerMat);
    outer.position.copy(position); outer.scale.setScalar(size);
    this.scene.add(outer);

    const innerMat = new THREE.SpriteMaterial({
      map: tex, color: 0xffffff, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const inner = new THREE.Sprite(innerMat);
    inner.position.copy(position); inner.scale.setScalar(size * 0.55);
    this.scene.add(inner);

    this.effects.push({
      mesh: outer, life: 0, maxLife: life,
      update: (dt, p) => { outer.scale.setScalar(size * (0.7 + p * 1.4)); outerMat.opacity = 1 - p; }
    });
    this.effects.push({
      mesh: inner, life: 0, maxLife: life * 0.75,
      update: (dt, p) => { inner.scale.setScalar(size * 0.55 * (0.8 + p * 0.9)); innerMat.opacity = 1 - p; }
    });
  }

  // ==================== M1 PUNCH AURA (DOUBLE-LAYERED ANIME SLASH) ====================
  spawnM1Aura(position, forwardDir, step = 1, colorHex = 0x00f0ff) {
    const isFinisher = step === 4;
    const radius = isFinisher ? 2.05 : 1.50;
    const bandHeight = isFinisher ? 1.15 : 0.72;
    const arcLen = isFinisher ? Math.PI * 1.25 : Math.PI * 0.90;

    // Outer colored energy ribbon + inner white-hot core ribbon
    [0, 1].forEach((layer) => {
      const geo = new THREE.CylinderGeometry(
        radius * (layer === 1 ? 0.92 : 1.0),
        radius * (layer === 1 ? 0.84 : 0.88),
        bandHeight * (layer === 1 ? 0.45 : 1.0),
        22, 1, true, -arcLen / 2, arcLen
      );
      const mat = new THREE.MeshBasicMaterial({
        map: getSlashRibbonTexture(), color: layer === 1 ? 0xffffff : colorHex,
        transparent: true, opacity: 1.0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const ribbon = new THREE.Mesh(geo, mat);
      ribbon.position.copy(position).add(new THREE.Vector3(0, 1.32, 0)).addScaledVector(forwardDir, 0.35);
      ribbon.rotation.order = 'YXZ';
      ribbon.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
      ribbon.rotation.z = step === 1 ? 0.28 : (step === 2 ? -0.38 : (step === 3 ? 1.15 : 0.08));
      this.scene.add(ribbon);

      const spinDir = (step % 2 === 1) ? 1 : -1;
      this.effects.push({
        mesh: ribbon, life: 0, maxLife: isFinisher ? 0.26 : 0.17,
        update: (dt, p) => {
          ribbon.rotation.y += spinDir * dt * (isFinisher ? 9.5 : 13);
          ribbon.scale.set(1 + p * 0.62, 1 - p * 0.25, 1 + p * 0.62);
          mat.opacity = 1.0 * (1 - p);
        }
      });
    });

    if (isFinisher) {
      const fPos = position.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(forwardDir, 1.25);
      this.spawnHitFlare(fPos, colorHex, 3.4, 0.2);
      this.spawnSparkBurst(fPos, 10, colorHex, 13, 0.28);
      this.spawnSmokeRing(position, 6, 4.4, 0.88);
    }
  }

  // ==================== SKILL 1 (YUJI): CURSED STRIKES ULTRA BARRAGE ====================
  spawnCursedStrikesHit(position, forwardDir, hitIndex = 1, colorHex = 0x00e5ff) {
    const isFinal = hitIndex === 3;
    const hitPos = position.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(forwardDir, 1.15);

    this.spawnM1Aura(position, forwardDir, isFinal ? 4 : hitIndex, colorHex);
    this.spawnSparkBurst(hitPos, isFinal ? 18 : 8, colorHex, isFinal ? 18 : 12, 0.3);

    // Sonic pressure cone shooting forward
    const ring = createShockwaveRing(colorHex, 0.22, isFinal ? 1.8 : 1.1);
    ring.position.copy(hitPos);
    ring.lookAt(hitPos.clone().add(forwardDir));
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: isFinal ? 0.38 : 0.22,
      update: (dt, p) => {
        ring.position.addScaledVector(forwardDir, dt * 10);
        ring.scale.setScalar(1 + p * (isFinal ? 4.8 : 2.8));
        ring.material.uniforms.uOpacity.value = 1 - p;
        ring.material.uniforms.uTime.value += dt;
      }
    });

    // 3rd Hit Finisher: Swirling GLSL Plasma Energy Dome + 8 Branched 3D Lightning Bolts + Dynamic Light!
    if (isFinal) {
      this.spawnDynamicLight(hitPos, colorHex, 36, 22, 0.36);
      const domeMat = createPlasmaShaderMaterial(0xffffff, colorHex, 12.0, true);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 22, 16), domeMat);
      dome.position.copy(hitPos);
      this.scene.add(dome);
      this.effects.push({
        mesh: dome, life: 0, maxLife: 0.38,
        update: (dt, p) => {
          dome.scale.setScalar(1 + p * 4.4);
          dome.rotation.y += dt * 7;
          domeMat.uniforms.uTime.value += dt;
          domeMat.uniforms.uOpacity.value = 1 - p;
        }
      });

      for (let i = 0; i < 8; i++) {
        const bolt = create3DLightningBolt(hitPos, 3.6, colorHex, false, 0.06);
        this.scene.add(bolt);
        this.effects.push({
          mesh: bolt, life: 0, maxLife: 0.28, sharedMat: bolt.userData.sharedMat,
          update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
        });
      }
      this.spawnGroundCrater(position, colorHex, 1.15);
      this.spawnRuneCircle(position, colorHex, 3.8, 0.55);
      this.spawnOrbitingRings(hitPos, colorHex, 2, 1.3, 0.35);
    }
  }

  // ==================== SKILL 1 (SUKUNA): ULTRA DISMANTLE / CLEAVE SLASH CAGE ====================
  spawnDismantleNet(position, forwardDir, colorHex = 0xff003c) {
    const center = position.clone().add(new THREE.Vector3(0, 1.4, 0)).addScaledVector(forwardDir, 1.6);
    this.spawnDynamicLight(center, colorHex, 32, 20, 0.28);

    // 10 razor-sharp crisscrossing anime slash ribbons forming a 3D Cleave Cage!
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.CylinderGeometry(2.1, 1.95, 0.42, 18, 1, true, -Math.PI * 0.5, Math.PI);
      const mat = new THREE.MeshBasicMaterial({
        map: getSlashRibbonTexture(), color: i % 3 === 0 ? 0xffffff : colorHex,
        transparent: true, opacity: 1.0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const slash = new THREE.Mesh(geo, mat);
      slash.position.copy(center).add(new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1));
      slash.rotation.set((Math.random() - 0.5) * 2.8, Math.atan2(forwardDir.x, forwardDir.z) + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2.8);
      this.scene.add(slash);
      this.effects.push({
        mesh: slash, life: 0, maxLife: 0.26,
        update: (dt, p) => {
          slash.scale.setScalar(1 + p * 1.45);
          mat.opacity = 1 - p;
        }
      });
    }
    this.spawnHitFlare(center, colorHex, 5.2, 0.22);
    this.spawnSparkBurst(center, 22, colorHex, 20, 0.34, 0.3);
    this.spawnOrbitingRings(center, colorHex, 3, 1.7, 0.34);
    this.spawnRuneCircle(position, colorHex, 4.4, 0.45);
  }

  // ==================== SKILL 2 (YUJI): CRUSHING BLOW ULTRA LEAP & 3D CRATER SLAM ====================
  spawnCrushingBlowLeap(position, colorHex = 0x00e5ff) {
    this.spawnSmokeRing(position, 8, 4.8, 0.95);
    // Swirling upward helical wind spiral
    const spiralMat = createPlasmaShaderMaterial(0xffffff, colorHex, 14.0, true);
    const spiral = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.6, 5.5, 18, 1, true), spiralMat);
    spiral.position.set(position.x, 2.75, position.z);
    this.scene.add(spiral);
    this.effects.push({
      mesh: spiral, life: 0, maxLife: 0.36,
      update: (dt, p) => {
        spiral.rotation.y += dt * 12;
        spiral.scale.set(1 + p * 0.8, 1 + p * 0.4, 1 + p * 0.8);
        spiralMat.uniforms.uTime.value += dt;
        spiralMat.uniforms.uOpacity.value = 0.85 * (1 - p);
      }
    });
  }

  spawnCrushingBlowSlam(position, colorHex = 0x00e5ff) {
    this.spawnDynamicLight(position, colorHex, 24, 22, 0.48);
    this.spawnGroundCrackDecal(position, 8.6);

    // 1. Towering GLSL Plasma Slam Pillar + White-Hot Inner Core Beam
    const pillarMat = createPlasmaShaderMaterial(0xffffff, colorHex, 14.0, true);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 2.8, 10.5, 20, 1, true), pillarMat);
    pillar.position.set(position.x, 5.25, position.z);
    this.scene.add(pillar);
    this.effects.push({
      mesh: pillar, life: 0, maxLife: 0.46,
      update: (dt, p) => {
        pillar.rotation.y += dt * 8;
        pillar.scale.set(1 + p * 1.6, 1 + p * 0.35, 1 + p * 1.6);
        pillarMat.uniforms.uTime.value += dt;
        pillarMat.uniforms.uOpacity.value = 0.95 * (1 - p);
      }
    });

    // 2. Classic JJS Ring of 16 Angled 3D Rock Slabs erupting from the ground!
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x525a68, roughness: 0.88 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 1.65), rockMat);
      const r = 3.0 + (i % 2) * 0.45;
      slab.position.set(position.x + Math.cos(a) * r, -0.5, position.z + Math.sin(a) * r);
      slab.lookAt(position.x, 0.2, position.z);
      slab.rotateX(0.58);
      this.scene.add(slab);
      this.effects.push({
        mesh: slab, life: 0, maxLife: 3.5,
        update: (dt, p) => {
          if (p < 0.08) slab.position.y = THREE.MathUtils.lerp(-0.5, 0.42, p / 0.08);
          else if (p > 0.78) slab.position.y = THREE.MathUtils.lerp(0.42, -0.8, (p - 0.78) / 0.22);
        }
      });
    }

    // 3. 14 Flying 3D Physics Debris Boulders
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.38), rockMat);
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      b.position.set(position.x + Math.cos(a) * 0.8, 0.3, position.z + Math.sin(a) * 0.8);
      const vel = new THREE.Vector3(Math.cos(a) * (6 + Math.random() * 6), 8 + Math.random() * 6, Math.sin(a) * (6 + Math.random() * 6));
      this.scene.add(b);
      this.effects.push({
        mesh: b, life: 0, maxLife: 0.9,
        update: (dt, p) => {
          vel.y -= 24 * dt;
          b.position.addScaledVector(vel, dt);
          b.rotation.x += dt * 8; b.rotation.z += dt * 6;
          if (b.position.y < 0.15) { b.position.y = 0.15; vel.y *= -0.35; }
          b.scale.setScalar(1 - p * 0.75);
        }
      });
    }

    // 4. Dual Concentric Shockwave Rings + Hit Flare + Billowing Dust
    [0, 1].forEach((idx) => {
      const groundRing = createShockwaveRing(idx === 0 ? colorHex : 0xffffff, 0.5, 2.4);
      groundRing.position.set(position.x, 0.12 + idx * 0.15, position.z);
      groundRing.rotation.x = -Math.PI / 2;
      this.scene.add(groundRing);
      this.effects.push({
        mesh: groundRing, life: 0, maxLife: 0.52 + idx * 0.12,
        update: (dt, p) => {
          groundRing.scale.setScalar(1 + p * (5.8 + idx * 1.4));
          groundRing.material.uniforms.uOpacity.value = 1 - p;
          groundRing.material.uniforms.uTime.value += dt;
        }
      });
    });

    this.spawnHitFlare(position.clone().add(new THREE.Vector3(0, 1.0, 0)), colorHex, 6.4, 0.28);
    this.spawnSparkBurst(position.clone().add(new THREE.Vector3(0, 1.0, 0)), 20, colorHex, 18, 0.4);
    this.spawnSmokeRing(position, 16, 9.2, 1.55);
    this.spawnSkyBeam(position, colorHex, 0xffffff, 1.3, 30, 0.42);
    this.spawnRuneCircle(position, colorHex, 5.2, 0.72);
  }

  // ==================== SKILL 2 (SUKUNA): ULTRA FUGA (DIVINE FLAME THERMOBARIC PILLAR) ====================
  spawnSukunaFuga(position, forwardDir) {
    const targetPos = position.clone().addScaledVector(forwardDir, 2.5);
    this.spawnDynamicLight(targetPos, 0xff5500, 32, 28, 0.75);
    this.spawnGroundCrackDecal(targetPos, 10.5);
    this.spawnSmokeRing(targetPos, 16, 9.5, 1.65, 0xff9944);

    // 1. Massive GLSL Swirling Thermobaric Fireball Dome
    const domeMat = createPlasmaShaderMaterial(0xfff4b8, 0xff2200, 16.0, true);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 18), domeMat);
    dome.position.set(targetPos.x, 1.2, targetPos.z);
    this.scene.add(dome);
    this.effects.push({
      mesh: dome, life: 0, maxLife: 0.65,
      update: (dt, p) => {
        dome.scale.setScalar(1 + p * 4.5);
        dome.rotation.y += dt * 6;
        domeMat.uniforms.uTime.value += dt;
        domeMat.uniforms.uOpacity.value = 1 - p;
      }
    });

    // 2. Towering 20-Unit Swirling Double-Layer Fire Tornado Pillar
    const innerMat = createPlasmaShaderMaterial(0xffffff, 0xffae00, 20.0, true);
    const innerPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 20, 20, 1, true), innerMat);
    innerPillar.position.set(targetPos.x, 10, targetPos.z);
    this.scene.add(innerPillar);
    this.effects.push({
      mesh: innerPillar, life: 0, maxLife: 0.62,
      update: (dt, p) => {
        innerPillar.rotation.y += dt * 11;
        innerPillar.scale.set(1 + p * 1.8, 1 + p * 0.25, 1 + p * 1.8);
        innerMat.uniforms.uTime.value += dt;
        innerMat.uniforms.uOpacity.value = 1 - p;
      }
    });

    const outerMat = createPlasmaShaderMaterial(0xff6600, 0xcc0000, 14.0, true);
    const outerPillar = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 4.2, 16, 20, 1, true), outerMat);
    outerPillar.position.set(targetPos.x, 8, targetPos.z);
    this.scene.add(outerPillar);
    this.effects.push({
      mesh: outerPillar, life: 0, maxLife: 0.74,
      update: (dt, p) => {
        outerPillar.rotation.y -= dt * 8;
        outerPillar.scale.set(1 + p * 2.4, 1 + p * 0.2, 1 + p * 2.4);
        outerMat.uniforms.uTime.value += dt;
        outerMat.uniforms.uOpacity.value = 0.85 * (1 - p);
      }
    });

    // 3. Expanding Ground Fire Ring + 24 Blazing Embers
    const fireRing = createShockwaveRing(0xff5500, 0.6, 2.8);
    fireRing.position.set(targetPos.x, 0.14, targetPos.z);
    fireRing.rotation.x = -Math.PI / 2;
    this.scene.add(fireRing);
    this.effects.push({
      mesh: fireRing, life: 0, maxLife: 0.65,
      update: (dt, p) => {
        fireRing.scale.setScalar(1 + p * 6.8);
        fireRing.material.uniforms.uOpacity.value = 1 - p;
        fireRing.material.uniforms.uTime.value += dt;
      }
    });

    this.spawnHitFlare(targetPos.clone().add(new THREE.Vector3(0, 2.0, 0)), 0xff6a00, 9.5, 0.42);
    this.spawnSparkBurst(targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)), 34, 0xffaa00, 24, 0.62);
    this.spawnSkyBeam(targetPos, 0xff5500, 0xfff4b8, 2.2, 42, 0.58);
    this.spawnRuneCircle(targetPos, 0xff6a00, 6.4, 0.85);
    this.spawnOrbitingRings(targetPos.clone().add(new THREE.Vector3(0, 2.0, 0)), 0xff6a00, 3, 2.4, 0.55);
  }

  // ==================== SKILL 3: GENUINE-LIMIT BLACK FLASH (KOKUSEN!) ====================
  spawnBlackFlash(position, forwardDir) {
    this.spawnDynamicLight(position, 0xff003c, 34, 28, 0.60);

    // 1. Pitch-Black Spatial-Distortion Void Core
    const voidCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 22, 18),
      new THREE.MeshBasicMaterial({ color: 0x030006, transparent: true, opacity: 1.0 })
    );
    voidCore.position.copy(position);
    this.scene.add(voidCore);
    this.effects.push({
      mesh: voidCore, life: 0, maxLife: 0.48,
      update: (dt, p) => {
        const s = p < 0.28 ? (1 + p * 4.2) : (2.18 * (1 - (p - 0.28) / 0.72));
        voidCore.scale.setScalar(Math.max(0.01, s));
      }
    });

    // 2. Swirling Crimson GLSL Plasma Distortion Shell
    const shellMat = createPlasmaShaderMaterial(0xff003c, 0x2a0010, 18.0, true);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.5, 22, 18), shellMat);
    shell.position.copy(position);
    this.scene.add(shell);
    this.effects.push({
      mesh: shell, life: 0, maxLife: 0.55,
      update: (dt, p) => {
        shell.scale.setScalar(1 + p * 5.6);
        shell.rotation.y += dt * 9; shell.rotation.x += dt * 6;
        shellMat.uniforms.uTime.value += dt;
        shellMat.uniforms.uOpacity.value = 1 - p;
      }
    });

    // 3. 24 True 3D Branched Jagged Crimson & Pitch-Black Lightning Bolts!
    for (let i = 0; i < 24; i++) {
      const isBlack = i % 3 === 0;
      const bolt = create3DLightningBolt(position, 4.8 + Math.random() * 3.0, 0xff003c, isBlack, isBlack ? 0.08 : 0.06);
      this.scene.add(bolt);
      this.effects.push({
        mesh: bolt, life: 0, maxLife: 0.46 + Math.random() * 0.16, sharedMat: bolt.userData.sharedMat,
        update: (dt, p) => {
          bolt.scale.setScalar(1 + p * 0.55);
          bolt.userData.sharedMat.opacity = 1 - p;
        }
      });
    }

    // 4. Three Orthogonal Tilted Shockwave Rings expanding simultaneously (Anime Signature!)
    [[0, 0, 0], [Math.PI / 2, 0.35, 0], [0.45, Math.PI / 2, 0.5]].forEach(([rx, ry, rz]) => {
      const ring = createShockwaveRing(0xff003c, 0.35, 2.5);
      ring.position.copy(position);
      ring.rotation.set(rx, ry, rz);
      this.scene.add(ring);
      this.effects.push({
        mesh: ring, life: 0, maxLife: 0.54,
        update: (dt, p) => {
          ring.scale.setScalar(1 + p * 6.8);
          ring.material.uniforms.uOpacity.value = 1 - p;
          ring.material.uniforms.uTime.value += dt;
        }
      });
    });

    // 5. Giant 4-Point Crimson Star Flare + 28 Black/Red Sparks + Ground Crater
    this.spawnHitFlare(position, 0xff003c, 9.6, 0.42);
    this.spawnSparkBurst(position, 28, 0xff003c, 24, 0.48, 0.35);
    this.spawnGroundCrater(position, 0xff003c, 1.85);
    this.spawnSkyBeam(position, 0xff003c, 0x120008, 1.8, 38, 0.52);
    this.spawnRuneCircle(position, 0xff003c, 6.2, 0.9);
    this.spawnOrbitingRings(position, 0xff003c, 4, 2.1, 0.52);
  }

  // ==================== SKILL 4: MANJI KICK STANCE & COUNTER KICK ====================
  spawnCounterStance(position, colorHex = 0x00e5ff) {
    this.spawnHitFlare(position.clone().add(new THREE.Vector3(0, 1.85, 0)), 0xffffff, 2.8, 0.38);
    const ring = createShockwaveRing(colorHex, 0.55, 1.45);
    ring.position.set(position.x, 0.1, position.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.58,
      update: (dt, p) => {
        ring.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.55);
        ring.material.uniforms.uOpacity.value = 0.95 * (1 - p * 0.5);
        ring.material.uniforms.uTime.value += dt;
      }
    });
  }

  spawnManjiCounterKick(position, forwardDir, colorHex = 0x00e5ff) {
    this.spawnDynamicLight(position, colorHex, 34, 20, 0.32);
    // Double-layered 270° Vertical Sweeping Crescent Kick Blade
    [0, 1].forEach((layer) => {
      const geo = new THREE.CylinderGeometry(2.3 * (layer === 1 ? 0.92 : 1), 2.1 * (layer === 1 ? 0.92 : 1), layer === 1 ? 0.55 : 1.25, 22, 1, true, -Math.PI * 0.65, Math.PI * 1.3);
      const mat = new THREE.MeshBasicMaterial({
        map: getSlashRibbonTexture(), color: layer === 1 ? 0xffffff : colorHex,
        transparent: true, opacity: 1.0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const arc = new THREE.Mesh(geo, mat);
      arc.position.copy(position).add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(forwardDir, 0.55);
      arc.rotation.order = 'YXZ';
      arc.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
      arc.rotation.z = Math.PI / 2;
      this.scene.add(arc);
      this.effects.push({
        mesh: arc, life: 0, maxLife: 0.30,
        update: (dt, p) => {
          arc.rotation.x -= dt * 11;
          arc.scale.setScalar(1 + p * 0.95);
          mat.opacity = 1 - p;
        }
      });
    });

    const hitPos = position.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(forwardDir, 1.2);
    for (let i = 0; i < 6; i++) {
      const bolt = create3DLightningBolt(hitPos, 3.2, colorHex, false, 0.055);
      this.scene.add(bolt);
      this.effects.push({
        mesh: bolt, life: 0, maxLife: 0.26, sharedMat: bolt.userData.sharedMat,
        update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
      });
    }
    this.spawnHitFlare(hitPos, colorHex, 5.2, 0.26);
    this.spawnSparkBurst(hitPos, 16, colorHex, 18, 0.34);
    this.spawnSmokeRing(position, 9, 6.2, 1.05);
  }


  // GONO SKILL 1: LIMITLESS RUSH (Orbiting Violet/Cyan Plasma Rings + Bolt Barrage)
  spawnGonoLimitlessRush(position, forwardDir, hitIndex = 1) {
    const colorHex = hitIndex === 3 ? 0x38bdf8 : 0xa855f7;
    const center = position.clone().add(new THREE.Vector3(0, 1.4, 0)).addScaledVector(forwardDir, 1.4);
    this.spawnDynamicLight(center, colorHex, 24, 22, 0.30);
    this.spawnM1Aura(position, forwardDir, hitIndex === 3 ? 4 : hitIndex, colorHex);
    this.spawnSparkBurst(center, 22, colorHex, 21, 0.36, 0.15);
    this.spawnOrbitingRings(center, colorHex, 2, 1.5, 0.32);

    const ring = createShockwaveRing(colorHex, 0.3, 2.1);
    ring.position.copy(center);
    ring.lookAt(center.clone().add(forwardDir));
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.36,
      update: (dt, p) => {
        ring.scale.setScalar(1 + p * 4.8);
        ring.material.uniforms.uOpacity.value = 1 - p;
        ring.material.uniforms.uTime.value += dt;
      }
    });

    if (hitIndex === 3) {
      this.spawnRuneCircle(position, 0x38bdf8, 4.8, 0.58);
      this.spawnSkyBeam(center, 0xa855f7, 0x38bdf8, 1.35, 28, 0.42);
      for (let i = 0; i < 12; i++) {
        const bolt = create3DLightningBolt(center, 4.5, colorHex, false, 0.065);
        this.scene.add(bolt);
        this.effects.push({
          mesh: bolt, life: 0, maxLife: 0.34, sharedMat: bolt.userData.sharedMat,
          update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
        });
      }
    }
  }

  // GONO SKILL 2: VOID BURST (Imploding Singularity Sphere + Twin Shockwave Halos)
  spawnGonoVoidBurst(position, forwardDir) {
    const center = position.clone().add(new THREE.Vector3(0, 1.5, 0)).addScaledVector(forwardDir, 2.2);
    this.spawnDynamicLight(center, 0xa855f7, 30, 26, 0.65);
    this.spawnGroundCrackDecal(center, 9.2);

    const coreMat = createPlasmaShaderMaterial(0x38bdf8, 0x3b0764, 18.0, true);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 18), coreMat);
    core.position.copy(center);
    this.scene.add(core);
    this.effects.push({
      mesh: core, life: 0, maxLife: 0.62,
      update: (dt, p) => {
        core.scale.setScalar(1 + p * 5.2);
        core.rotation.y += dt * 10;
        coreMat.uniforms.uTime.value += dt;
        coreMat.uniforms.uOpacity.value = 1 - p;
      }
    });

    [0, Math.PI / 2].forEach((rot) => {
      const halo = createShockwaveRing(0x38bdf8, 0.5, 2.4);
      halo.position.copy(center);
      halo.rotation.x = rot;
      this.scene.add(halo);
      this.effects.push({
        mesh: halo, life: 0, maxLife: 0.52,
        update: (dt, p) => {
          halo.scale.setScalar(1 + p * 5.6);
          halo.material.uniforms.uOpacity.value = 1 - p;
          halo.material.uniforms.uTime.value += dt;
        }
      });
    });

    for (let i = 0; i < 14; i++) {
      const bolt = create3DLightningBolt(center, 4.8, 0xa855f7, false, 0.065);
      this.scene.add(bolt);
      this.effects.push({
        mesh: bolt, life: 0, maxLife: 0.42, sharedMat: bolt.userData.sharedMat,
        update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
      });
    }
    this.spawnHitFlare(center, 0xc084fc, 8.8, 0.36);
    this.spawnSparkBurst(center, 30, 0x38bdf8, 23, 0.52);
    this.spawnSkyBeam(center, 0xa855f7, 0x38bdf8, 1.9, 36, 0.55);
    this.spawnRuneCircle(center, 0xa855f7, 6.0, 0.88);
    this.spawnOrbitingRings(center, 0x38bdf8, 3, 2.2, 0.52);
  }

  // ==================== AWAKENING (G): YUJI VESSEL / SUKUNA MALEVOLENT SHRINE ====================
  spawnAwakeningBurst(position, colorHex = 0xff003c, characterId = 'yuji') {
    const isSukuna = characterId === 'sukuna';
    this.spawnDynamicLight(position, colorHex, 28, 26, 0.95);

    // Towering GLSL Plasma Cursed-Energy Pillar
    const pillarMat = createPlasmaShaderMaterial(0xffffff, colorHex, 16.0, true);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.8, 22, 24, 1, true), pillarMat);
    pillar.position.set(position.x, 11, position.z);
    this.scene.add(pillar);
    this.effects.push({
      mesh: pillar, life: 0, maxLife: 0.95,
      update: (dt, p) => {
        pillar.rotation.y += dt * 9;
        pillar.scale.set(1 + p * 1.8, 1, 1 + p * 1.8);
        pillarMat.uniforms.uTime.value += dt;
        pillarMat.uniforms.uOpacity.value = 0.95 * (1 - p);
      }
    });

    if (characterId === 'gono') {
      this.spawnGonoVoidBurst(position, new THREE.Vector3(0, 0, -1));
    }
    // If Sukuna: Erupt a massive Crimson Malevolent Shrine Domain Dome + 14 Air Slashes!
    if (isSukuna) {
      const domeMat = createPlasmaShaderMaterial(0xff003c, 0x26000a, 10.0, true);
      const domainDome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 24, 18), domeMat);
      domainDome.position.copy(position);
      this.scene.add(domainDome);
      this.effects.push({
        mesh: domainDome, life: 0, maxLife: 1.15,
        update: (dt, p) => {
          domainDome.scale.setScalar(1 + p * 8.5);
          domainDome.rotation.y += dt * 3;
          domeMat.uniforms.uTime.value += dt;
          domeMat.uniforms.uOpacity.value = 0.85 * (1 - p);
        }
      });
      this.spawnDismantleNet(position, new THREE.Vector3(0, 0, -1), 0xff003c);
    }

    // 10 3D Jagged Lightning Bolts erupting around the awakened sorcerer
    for (let i = 0; i < 10; i++) {
      const bolt = create3DLightningBolt(position.clone().add(new THREE.Vector3(0, 1.5, 0)), 5.0, colorHex, isSukuna && i % 3 === 0, 0.065);
      this.scene.add(bolt);
      this.effects.push({
        mesh: bolt, life: 0, maxLife: 0.55, sharedMat: bolt.userData.sharedMat,
        update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
      });
    }

    // 18 Levitating 3D Boulders rising and orbiting upward!
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 2.2 + Math.random() * 2.8;
      const rock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), rockMat);
      rock.position.set(position.x + Math.cos(a) * r, 0.25, position.z + Math.sin(a) * r);
      this.scene.add(rock);
      const riseSpeed = 3.0 + Math.random() * 3.5;
      this.effects.push({
        mesh: rock, life: 0, maxLife: 1.25,
        update: (dt, p) => {
          rock.position.y += riseSpeed * dt * (1 - p * 0.45);
          rock.rotation.x += dt * 5; rock.rotation.y += dt * 6;
          rock.scale.setScalar(1 - p * 0.8);
        }
      });
    }

    this.spawnGroundCrater(position, colorHex, 2.0);
    this.spawnRuneCircle(position, colorHex, 7.2, 1.25);
    this.spawnSkyBeam(position, colorHex, 0xffffff, 2.5, 48, 0.85);
  }

  // ==================== DASH AFTERIMAGE, JUMP, BLOCK, PARRY ====================
  spawnAfterimage(sourceRoot, colorHex = 0x00e5ff) {
    const ghost = new THREE.Group();
    sourceRoot.updateMatrixWorld(true);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    sourceRoot.traverse((child) => {
      if (child.isMesh && child.visible && child.name !== 'guardShield' && child.name !== 'auraRing' && child.name !== 'ceGlow' && child.name !== 'outline' && child.name !== 'auraShell') {
        const clone = new THREE.Mesh(child.geometry, ghostMat);
        clone.applyMatrix4(child.matrixWorld);
        ghost.add(clone);
      }
    });
    this.scene.add(ghost);
    this.effects.push({
      mesh: ghost, life: 0, maxLife: 0.28, sharedMat: ghostMat,
      update: (dt, p) => { ghostMat.opacity = 0.45 * (1 - p); }
    });
  }

  spawnJumpDust(position) {
    const ring = createShockwaveRing(0xe2e8f0, 0.25, 1.05);
    ring.position.set(position.x, 0.06, position.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.24,
      update: (dt, p) => { ring.scale.setScalar(1 + p * 2.1); ring.material.uniforms.uOpacity.value = 0.75 * (1 - p); }
    });
    this.spawnSmokeRing(position, 6, 3.6, 0.75);
  }

  spawnLandDust(position) { this.spawnSmokeRing(position, 5, 3.0, 0.7); }

  spawnBlockSparks(position, forwardDir) {
    this.spawnHitFlare(position, 0xffaa00, 2.5, 0.14);
    this.spawnSparkBurst(position, 12, 0xffcc00, 14, 0.24);
  }

  spawnParryBurst(position, forwardDir) {
    this.spawnDynamicLight(position, 0xffd700, 32, 18, 0.28);
    this.spawnHitFlare(position, 0xffd700, 5.4, 0.26);
    const ring = createShockwaveRing(0xffd700, 0.3, 1.6);
    ring.position.copy(position);
    ring.lookAt(position.clone().add(forwardDir));
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.36,
      update: (dt, p) => { ring.scale.setScalar(1 + p * 4.8); ring.material.uniforms.uOpacity.value = 1 - p; ring.material.uniforms.uTime.value += dt; }
    });
    this.spawnBlockSparks(position, forwardDir);
  }

  spawnGroundCrackDecal(position, size = 5.5) {
    const mat = new THREE.MeshBasicMaterial({
      map: getGroundCrackTexture(), transparent: true, opacity: 0.92,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    decal.rotation.x = -Math.PI / 2;
    decal.rotation.z = Math.random() * Math.PI * 2;
    decal.position.set(position.x, 0.05, position.z);
    this.scene.add(decal);
    this.effects.push({
      mesh: decal, life: 0, maxLife: 6.5,
      update: (dt, p) => { if (p > 0.72) mat.opacity = 0.92 * (1 - (p - 0.72) / 0.28); }
    });
  }

  spawnFallBounce(position) {
    this.spawnGroundCrackDecal(position, 3.2);
    this.spawnSmokeRing(position, 6, 3.8, 0.85);
  }

  spawnDashDust(position, forwardDir, colorHex = 0x00e5ff) {
    this.spawnSmokeRing(position, 5, 4.0, 0.75);
    const ring = createShockwaveRing(colorHex, 0.2, 0.95);
    ring.position.copy(position).add(new THREE.Vector3(0, 1.0, 0));
    ring.lookAt(ring.position.clone().add(forwardDir));
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.22,
      update: (dt, p) => { ring.scale.setScalar(1 + p * 2.4); ring.material.uniforms.uOpacity.value = 0.8 * (1 - p); }
    });
  }

  spawnDashCone(position, forwardDir, colorHex = 0xffffff) {
    this.spawnDashDust(position, forwardDir, colorHex);
  }

  spawnGroundCrater(position, colorHex = 0x00e5ff, scaleMult = 1.0) {
    this.spawnGroundCrackDecal(position, 5.6 * scaleMult);
    this.spawnSmokeRing(position, 10, 6.5 * scaleMult, 1.2 * scaleMult);
    const ring = createShockwaveRing(colorHex, 0.4, 1.9 * scaleMult);
    ring.position.set(position.x, 0.08, position.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: 0.48,
      update: (dt, p) => { ring.scale.setScalar(1 + p * 4.6 * scaleMult); ring.material.uniforms.uOpacity.value = 1 - p; ring.material.uniforms.uTime.value += dt; }
    });
  }

  spawnCursedOrb(position, forwardDir, colorHex = 0xc084fc, size = 0.65) {
    const mat = createPlasmaShaderMaterial(0xffffff, colorHex, 14.0, true);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), mat);
    orb.position.copy(position);
    this.scene.add(orb);
    this.effects.push({
      mesh: orb, life: 0, maxLife: 0.55,
      update: (dt, p) => {
        orb.position.addScaledVector(forwardDir, dt * 19);
        orb.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.55);
        mat.uniforms.uTime.value += dt;
        mat.uniforms.uOpacity.value = 1 - p * 0.85;
      }
    });
  }

  spawnDomainPulse(position, colorHex = 0xff003c) {
    this.spawnDynamicLight(position, colorHex, 48, 30, 0.7);
    const domeMat = createPlasmaShaderMaterial(0xffffff, colorHex, 14.0, true);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 22, 16), domeMat);
    dome.position.copy(position);
    this.scene.add(dome);
    this.effects.push({
      mesh: dome, life: 0, maxLife: 0.70,
      update: (dt, p) => {
        dome.scale.setScalar(1 + p * 7.8); dome.rotation.y += dt * 4;
        domeMat.uniforms.uTime.value += dt;
        domeMat.uniforms.uOpacity.value = 0.92 * (1 - p);
      }
    });
    this.spawnGroundCrater(position, colorHex, 1.75);
  }

  spawnImpact(position, forwardDir, mode = 'PRIMARY') {
    if (mode === 'BLACK_FLASH') {
      this.spawnBlackFlash(position, forwardDir);
      return;
    }

    const isDelayed = mode === 'DELAYED';
    const isGuardBreak = mode === 'GUARD_BREAK';
    const primaryColor = isGuardBreak ? 0xffb800 : (isDelayed ? 0x008cff : 0x00f6ff);

    this.spawnHitFlare(position, primaryColor, isDelayed ? 4.8 : 2.8, isDelayed ? 0.26 : 0.16);
    this.spawnSparkBurst(position, isDelayed ? 16 : 8, primaryColor, isDelayed ? 17 : 12, isDelayed ? 0.34 : 0.22);

    const ring = createShockwaveRing(primaryColor, 0.25, isDelayed ? 1.8 : 1.2);
    ring.position.copy(position);
    ring.lookAt(position.clone().add(forwardDir));
    this.scene.add(ring);
    this.effects.push({
      mesh: ring, life: 0, maxLife: isDelayed ? 0.38 : 0.24,
      update: (dt, p) => { ring.scale.setScalar(1 + p * (isDelayed ? 4.8 : 3.2)); ring.material.uniforms.uOpacity.value = 1 - p; ring.material.uniforms.uTime.value += dt; }
    });

    if (isDelayed || isGuardBreak) {
      this.spawnDynamicLight(position, primaryColor, 34, 22, 0.34);
      const plasmaMat = createPlasmaShaderMaterial(0xffffff, primaryColor, 14.0, true);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 14), plasmaMat);
      sphere.position.copy(position);
      this.scene.add(sphere);
      this.effects.push({
        mesh: sphere, life: 0, maxLife: 0.32,
        update: (dt, p) => {
          sphere.scale.setScalar(1 + p * 3.6);
          plasmaMat.uniforms.uTime.value += dt;
          plasmaMat.uniforms.uOpacity.value = 1 - p;
        }
      });

      for (let i = 0; i < 8; i++) {
        const bolt = create3DLightningBolt(position, 3.8, primaryColor, false, 0.06);
        this.scene.add(bolt);
        this.effects.push({
          mesh: bolt, life: 0, maxLife: 0.30, sharedMat: bolt.userData.sharedMat,
          update: (dt, p) => { bolt.userData.sharedMat.opacity = 1 - p; }
        });
      }
      this.spawnGroundCrater(position, primaryColor, 1.05);
    }
  }

  spawnSlash(position, forwardDir, colorHex = 0xff1e42) {
    const geo = new THREE.CylinderGeometry(1.8, 1.6, 0.85, 18, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
    const mat = new THREE.MeshBasicMaterial({
      map: getSlashRibbonTexture(), color: colorHex, transparent: true, opacity: 0.98,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const slash = new THREE.Mesh(geo, mat);
    slash.position.copy(position);
    slash.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
    slash.rotation.z = (Math.random() - 0.5) * 1.2;
    this.scene.add(slash);
    this.effects.push({
      mesh: slash, life: 0, maxLife: 0.25,
      update: (dt, p) => { slash.position.addScaledVector(forwardDir, dt * 18); slash.scale.setScalar(1 + p * 1.4); mat.opacity = 1 - p; }
    });
  }

  update(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life += dt;
      const p = Math.min(1, fx.life / fx.maxLife);
      fx.update(dt, p);
      if (fx.life >= fx.maxLife) {
        this.scene.remove(fx.mesh);
        if (fx.sharedMat) {
          fx.sharedMat.dispose();
        } else {
          if (fx.mesh.geometry) fx.mesh.geometry.dispose();
          if (fx.mesh.material) fx.mesh.material.dispose();
        }
        this.effects.splice(i, 1);
      }
    }
  }
}
