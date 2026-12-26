import * as THREE from 'three';
import { createCaveRockTexture, createSignTexture } from '../engine/textures.js';

export const CAVE_ZONES = [
  { id: 1, grade: 'GRADE 4', name: 'AREA 1 • GRADE 4 CAVERN',    zCenter: 0,    color: '#4ade80', hex: 0x4ade80, curseId: 'curse_g4', hp: 55,  dmg: 6,  coins: 15,  count: 2 },
  { id: 2, grade: 'GRADE 3', name: 'AREA 2 • GRADE 3 HOLLOW',    zCenter: -44,  color: '#38bdf8', hex: 0x38bdf8, curseId: 'curse_g3', hp: 95,  dmg: 10, coins: 35,  count: 2 },
  { id: 3, grade: 'GRADE 2', name: 'AREA 3 • GRADE 2 MIRE',      zCenter: -88,  color: '#c084fc', hex: 0xc084fc, curseId: 'curse_g2', hp: 150, dmg: 14, coins: 65,  count: 2 },
  { id: 4, grade: 'GRADE 1', name: 'AREA 4 • GRADE 1 DEPTHS',    zCenter: -132, color: '#ff5722', hex: 0xff5722, curseId: 'curse_g1', hp: 230, dmg: 19, coins: 110, count: 2 },
  { id: 5, grade: 'SPECIAL', name: 'AREA 5 • SPECIAL GRADE CORE',zCenter: -182, color: '#ff003c', hex: 0xff003c, curseId: 'curse_sg', hp: 420, dmg: 26, coins: 300, count: 1 }
];

export function buildCursedCaveMap(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const wallMat = new THREE.MeshStandardMaterial({
    map: createCaveRockTexture('#161924', '#475569'),
    roughness: 0.92
  });

  // Main continuous cavern floor & ceiling spanning all 5 areas (Z from +24 to -216)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 250),
    new THREE.MeshStandardMaterial({ map: createCaveRockTexture('#1a1d28', '#334155'), roughness: 0.88 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -96);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(48, 250), wallMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 15, -96);
  group.add(ceiling);

  // Outer cavern rock walls (left, right, entrance back, boss back)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(4, 16, 250), wallMat);
  leftWall.position.set(-22, 8, -96); group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(4, 16, 250), wallMat);
  rightWall.position.set(22, 8, -96); group.add(rightWall);

  const backEntrance = new THREE.Mesh(new THREE.BoxGeometry(48, 16, 4), wallMat);
  backEntrance.position.set(0, 8, 24); group.add(backEntrance);

  const bossBackWall = new THREE.Mesh(new THREE.BoxGeometry(48, 16, 4), wallMat);
  bossBackWall.position.set(0, 8, -214); group.add(bossBackWall);

  // Build each of the 5 distinct Grade Chambers + Glowing Crystals + Archway Gates
  CAVE_ZONES.forEach((z, idx) => {
    const glowMat = new THREE.MeshBasicMaterial({ color: z.hex });

    // Glowing floor rune circle marking each Grade Chamber
    const rune = new THREE.Mesh(
      new THREE.RingGeometry(z.id === 5 ? 8.5 : 5.2, z.id === 5 ? 9.4 : 5.8, 32),
      new THREE.MeshBasicMaterial({ color: z.hex, side: THREE.DoubleSide, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.set(0, 0.05, z.zCenter);
    group.add(rune);

    // Chamber Point Light
    const pt = new THREE.PointLight(z.hex, z.id === 5 ? 36 : 22, 34, 1.5);
    pt.position.set(0, 9.5, z.zCenter);
    group.add(pt);

    // Glowing Cursed Crystals / Stalagmites along chamber sides
    for (let s = -1; s <= 1; s += 2) {
      for (let k = -1; k <= 1; k++) {
        const crystal = new THREE.Mesh(
          new THREE.ConeGeometry(0.9 + idx * 0.18, 3.8 + idx * 0.9, 6),
          glowMat
        );
        crystal.position.set(s * (15 + (k % 2) * 2), 1.8, z.zCenter + k * 10);
        crystal.rotation.z = s * 0.22;
        group.add(crystal);
      }
    }

    // Tunnel Divider Archway + Grade Sign before each next area
    if (idx > 0) {
      const gateZ = z.zCenter + 21;
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(8, 15, 4), wallMat);
      pillarL.position.set(-14, 7.5, gateZ); group.add(pillarL);
      const pillarR = new THREE.Mesh(new THREE.BoxGeometry(8, 15, 4), wallMat);
      pillarR.position.set(14, 7.5, gateZ); group.add(pillarR);
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(24, 5, 4), wallMat);
      archTop.position.set(0, 12.5, gateZ); group.add(archTop);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 2.8),
        new THREE.MeshBasicMaterial({ map: createSignTexture(z.grade, z.name, '#0a0d16', z.color) })
      );
      sign.position.set(0, 11.2, gateZ + 2.1);
      group.add(sign);
    }
  });

  return {
    group,
    destructibles: [],
    bounds: { type: 'box', minX: -18.5, maxX: 18.5, minZ: -206, maxZ: 18 },
    resetProps() {},
    getZoneForZ(zPos) {
      if (zPos > -22) return CAVE_ZONES[0];
      if (zPos > -66) return CAVE_ZONES[1];
      if (zPos > -110) return CAVE_ZONES[2];
      if (zPos > -156) return CAVE_ZONES[3];
      return CAVE_ZONES[4];
    }
  };
}
