import * as THREE from 'three';
import {
  createDaylightRoadTexture,
  createPlazaTileTexture,
  createParkGrassTexture,
  createSubwayTileTexture,
  createAwningTexture,
  createDaylightBuildingTexture,
  createSignTexture
} from '../engine/textures.js';

export function buildJJSCityMap(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const destructibles = [];
  const debrisList = [];

  // 1. Massive 190x190 City Asphalt Ground
  const roadTex = createDaylightRoadTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 190),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.84 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Central JJS Crossroads Plaza (40x40 raised tiled square + curb)
  const plazaTex = createPlazaTileTexture();
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(38, 0.16, 38),
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.8 })
  );
  plaza.position.set(0, 0.08, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Yellow Center Road Lines + White Crosswalks radiating N/S/E/W
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.75 });
  for (let i = -3; i <= 3; i++) {
    const zS1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.6), stripeMat);
    zS1.rotation.x = -Math.PI / 2; zS1.position.set(i * 2.4, 0.03, -24); group.add(zS1);
    const zS2 = zS1.clone(); zS2.position.set(i * 2.4, 0.03, 24); group.add(zS2);
    const xS1 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), stripeMat);
    xS1.rotation.x = -Math.PI / 2; xS1.position.set(-24, 0.03, i * 2.4); group.add(xS1);
    const xS2 = xS1.clone(); xS2.position.set(24, 0.03, i * 2.4); group.add(xS2);
  }
  for (let d = 30; d <= 68; d += 7) {
    const dashN = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.8), yellowLineMat);
    dashN.rotation.x = -Math.PI / 2; dashN.position.set(0, 0.03, -d); group.add(dashN);
    const dashS = dashN.clone(); dashS.position.set(0, 0.03, d); group.add(dashS);
    const dashW = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.45), yellowLineMat);
    dashW.rotation.x = -Math.PI / 2; dashW.position.set(-d, 0.03, 0); group.add(dashW);
    const dashE = dashW.clone(); dashE.position.set(d, 0.03, 0); group.add(dashE);
  }

  // ==================== LANDMARK 1 (NE): TWIN TOWERS + SKYBRIDGE + ENTERABLE LOBBY ====================
  const towerGlassMat = new THREE.MeshStandardMaterial({
    map: createDaylightBuildingTexture('#dbe4f0', '#3b78b8'),
    roughness: 0.35, metalness: 0.25
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });

  // Tower 1 (with open ground-floor lobby arches!)
  const t1Upper = new THREE.Mesh(new THREE.BoxGeometry(16, 44, 16), towerGlassMat);
  t1Upper.position.set(36, 29, -40); t1Upper.castShadow = true; t1Upper.receiveShadow = true;
  group.add(t1Upper);
  // 4 Corner Lobby Pillars for Tower 1 (you can walk right inside!)
  [[-6.8, -6.8], [6.8, -6.8], [-6.8, 6.8], [6.8, 6.8]].forEach(([ox, oz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7, 2.4), concreteMat);
    col.position.set(36 + ox, 3.5, -40 + oz); col.castShadow = true; col.receiveShadow = true;
    group.add(col);
  });

  // Tower 2
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(16, 51, 16), towerGlassMat);
  t2.position.set(58, 25.5, -40); t2.castShadow = true; t2.receiveShadow = true;
  group.add(t2);

  // Iconic Elevated Glass Skybridge connecting Twin Towers
  const skybridge = new THREE.Mesh(
    new THREE.BoxGeometry(10, 5.2, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.22, metalness: 0.35, transparent: true, opacity: 0.85 })
  );
  skybridge.position.set(47, 36, -40); skybridge.castShadow = true;
  group.add(skybridge);

  const towerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 2.8),
    new THREE.MeshBasicMaterial({ map: createSignTexture('TWIN TOWERS', 'SHIBUYA SKYBRIDGE', '#0f172a', '#38bdf8') })
  );
  towerSign.position.set(36, 9.2, -31.8);
  group.add(towerSign);

  // ==================== LANDMARK 2 (SE): 2-STORY JJS SHOPPING MALL ====================
  const mallWallMat = new THREE.MeshStandardMaterial({
    map: createDaylightBuildingTexture('#e5e7eb', '#2563eb'),
    roughness: 0.55
  });
  const mallUpper = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 20), mallWallMat);
  mallUpper.position.set(40, 13, 40); mallUpper.castShadow = true; mallUpper.receiveShadow = true;
  group.add(mallUpper);

  // Open ground-floor mall atrium pillars
  [[-11, -8.5], [0, -8.5], [11, -8.5], [-11, 8.5], [11, 8.5]].forEach(([ox, oz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7, 2.2), concreteMat);
    p.position.set(40 + ox, 3.5, 40 + oz); p.castShadow = true;
    group.add(p);
  });
  const mallBack = new THREE.Mesh(new THREE.BoxGeometry(26, 7, 1.5), concreteMat);
  mallBack.position.set(40, 3.5, 49.2); group.add(mallBack);

  const mallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 3.0),
    new THREE.MeshBasicMaterial({ map: createSignTexture('JJS MALL', 'SHIBUYA PLAZA 109', '#1e1b4b', '#facc15') })
  );
  mallSign.position.set(40, 10.2, 29.8);
  group.add(mallSign);

  // ==================== LANDMARK 3 (NW): OPEN JJS CAFE + GREEN PARK ====================
  const grassMat = new THREE.MeshStandardMaterial({ map: createParkGrassTexture(), roughness: 0.92 });
  const parkLawn = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 34), grassMat);
  parkLawn.position.set(-40, 0.07, -40); parkLawn.receiveShadow = true;
  group.add(parkLawn);

  const cafeWallMat = new THREE.MeshStandardMaterial({ color: 0xead8c5, roughness: 0.78 });
  const cafeRoof = new THREE.Mesh(new THREE.BoxGeometry(18, 1.4, 15), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  cafeRoof.position.set(-42, 8.8, -42); cafeRoof.castShadow = true; group.add(cafeRoof);
  const cafeBack = new THREE.Mesh(new THREE.BoxGeometry(18, 8.2, 1), cafeWallMat);
  cafeBack.position.set(-42, 4.1, -49); cafeBack.castShadow = true; group.add(cafeBack);
  const cafeLeft = new THREE.Mesh(new THREE.BoxGeometry(1, 8.2, 14), cafeWallMat);
  cafeLeft.position.set(-50.5, 4.1, -42); cafeLeft.castShadow = true; group.add(cafeLeft);

  // Striped Cafe Awning & Counter
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(18.4, 0.4, 3.6),
    new THREE.MeshStandardMaterial({ map: createAwningTexture('#dc2626', '#f8fafc'), roughness: 0.7 })
  );
  awning.position.set(-42, 7.6, -33.6); awning.rotation.x = 0.25; awning.castShadow = true;
  group.add(awning);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(10, 1.4, 1.8), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
  counter.position.set(-42, 0.7, -44); group.add(counter);

  const cafeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.4),
    new THREE.MeshBasicMaterial({ map: createSignTexture('JJS CAFE', 'OPEN 24 HOURS', '#2b1d14', '#ffb800') })
  );
  cafeSign.position.set(-42, 9.8, -34.2);
  group.add(cafeSign);

  // ==================== LANDMARK 4 (SW): SUBWAY STATION + PARKED TRAIN ====================
  const subTileMat = new THREE.MeshStandardMaterial({ map: createSubwayTileTexture(), roughness: 0.65 });
  const subFloor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 26), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
  subFloor.position.set(-42, 0.1, 42); subFloor.receiveShadow = true; group.add(subFloor);

  // Yellow safety edge along train platform
  const safetyLine = new THREE.Mesh(new THREE.BoxGeometry(24, 0.04, 0.65), yellowLineMat);
  safetyLine.position.set(-42, 0.22, 46.5); group.add(safetyLine);

  const subRoof = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 }));
  subRoof.position.set(-42, 7.8, 42); subRoof.castShadow = true; group.add(subRoof);

  const subBackWall = new THREE.Mesh(new THREE.BoxGeometry(30, 7.5, 1.2), subTileMat);
  subBackWall.position.set(-42, 3.8, 53.5); group.add(subBackWall);
  const subSideWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.5, 24), subTileMat);
  subSideWall.position.set(-56.5, 3.8, 42); group.add(subSideWall);

  const subSign = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 2.8),
    new THREE.MeshBasicMaterial({ map: createSignTexture('SUBWAY B1', 'SHIBUYA STATION', '#0c1e35', '#00e5ff') })
  );
  subSign.position.set(-42, 8.2, 29.8);
  group.add(subSign);

  // Detailed Parked Japanese Commuter Train inside Subway Bay!
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-42, 2.2, 49.5);
  const trainBody = new THREE.Mesh(
    new THREE.BoxGeometry(22, 3.8, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.4 })
  );
  trainBody.castShadow = true; trainGroup.add(trainBody);
  const trainStripe = new THREE.Mesh(new THREE.BoxGeometry(22.1, 0.65, 3.65), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 }));
  trainStripe.position.y = -0.35; trainGroup.add(trainStripe);
  const trainWin = new THREE.Mesh(new THREE.BoxGeometry(19, 1.2, 3.68), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.7 }));
  trainWin.position.y = 0.6; trainGroup.add(trainWin);
  group.add(trainGroup);

  // ==================== OUTER CITY SKYLINE & STREET PROPS ====================
  const aptTex1 = createDaylightBuildingTexture('#d6ccc0', '#4c6d8a');
  const aptTex2 = createDaylightBuildingTexture('#c2cbd6', '#3d5a80');
  [
    [0, -76, 34, 34, 16, aptTex2], [0, 76, 34, 28, 16, aptTex1],
    [-76, 0, 16, 30, 34, aptTex2], [76, 0, 16, 36, 34, aptTex1],
    [-68, -68, 22, 40, 22, aptTex1], [68, 68, 22, 38, 22, aptTex2]
  ].forEach(([x, z, w, h, d, tex]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
    b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true;
    group.add(b);
  });

  // Blocky Roblox Park Trees & Streetlamps
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f8540, roughness: 0.8 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc });

  [[-17, -17], [17, -17], [-17, 17], [17, 17], [-28, -28], [-50, -28], [-28, -50]].forEach(([x, z]) => {
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 0.85), trunkMat);
    trunk.position.set(x, 1.8, z); trunk.castShadow = true; group.add(trunk);
    const leaves = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 3.4), leafMat);
    leaves.position.set(x, 4.6, z); leaves.castShadow = true; group.add(leaves);
  });

  [[-19, -8], [19, -8], [-19, 8], [19, 8]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), poleMat);
    pole.position.set(x, 3.6, z); pole.castShadow = true; group.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.45), lampGlowMat);
    head.position.set(x > 0 ? x - 0.5 : x + 0.5, 7.1, z); group.add(head);
  });

  // ==================== DESTRUCTIBLE JJS PROPS (CARS, VENDING MACHINES, WALLS, BARRIERS) ====================
  const propSpecs = [
    [-13, -13, 'vending'], [13, -13, 'vending'], [-13, 13, 'barrier'], [13, 13, 'barrier'],
    [0, -19, 'wall'], [0, 19, 'wall'], [-19, 0, 'wall'], [19, 0, 'wall'],
    [8, -32, 'car_red'], [-8, 32, 'car_blue'], [30, 8, 'car_white'], [-30, -8, 'vending']
  ];

  propSpecs.forEach(([x, z, type]) => {
    const isVend = type === 'vending';
    const isWall = type === 'wall';
    const isCar = type.startsWith('car_');
    let mesh;
    if (isCar) {
      const carColor = type === 'car_red' ? 0xdc2626 : (type === 'car_blue' ? 0x2563eb : 0xf1f5f9);
      mesh = new THREE.Group();
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 4.6), new THREE.MeshStandardMaterial({ color: carColor, roughness: 0.3, metalness: 0.35 }));
      chassis.position.y = 0.7; chassis.castShadow = true; mesh.add(chassis);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 2.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.6 }));
      cabin.position.set(0, 1.55, -0.2); cabin.castShadow = true; mesh.add(cabin);
      mesh.position.set(x, 0, z);
      mesh.userData.debrisColor = carColor;
    } else {
      const col = isVend ? 0xd93848 : (isWall ? 0x9ca3af : 0x64748b);
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(isVend ? 1.5 : (isWall ? 4.2 : 2.6), isVend ? 2.4 : (isWall ? 2.4 : 1.1), isVend ? 1.0 : 0.75),
        new THREE.MeshStandardMaterial({ color: col, roughness: isVend ? 0.35 : 0.85 })
      );
      mesh.position.set(x, isVend ? 1.2 : (isWall ? 1.2 : 0.55), z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.debrisColor = col;
    }
    group.add(mesh);
    destructibles.push({ mesh, alive: true, radius: isCar ? 2.6 : 1.8 });
  });

  function shatterProp(prop, hitDir) {
    if (!prop.alive) return;
    prop.alive = false;
    prop.mesh.visible = false;
    const col = prop.mesh.userData.debrisColor || 0x9ca3af;
    const origin = prop.mesh.position.clone().add(new THREE.Vector3(0, 0.9, 0));

    for (let i = 0; i < 12; i++) {
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 })
      );
      piece.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 1.0, (Math.random() - 0.5) * 1.4));
      piece.castShadow = true;
      group.add(piece);
      debrisList.push({
        mesh: piece,
        vel: hitDir.clone().multiplyScalar(8 + Math.random() * 8).add(new THREE.Vector3(
          (Math.random() - 0.5) * 7, 5 + Math.random() * 7, (Math.random() - 0.5) * 7
        )),
        life: 0
      });
    }
  }

  function updateDebris(dt) {
    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i];
      d.life += dt;
      d.vel.y -= 22 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += dt * 7;
      d.mesh.rotation.y += dt * 6;
      if (d.mesh.position.y < 0.22) {
        d.mesh.position.y = 0.22;
        d.vel.y *= -0.36;
        d.vel.x *= 0.72;
        d.vel.z *= 0.72;
      }
      if (d.life > 3.2) {
        group.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        debrisList.splice(i, 1);
      }
    }
  }

  return {
    group,
    destructibles,
    shatterProp,
    updateDebris,
    bounds: { type: 'circle', radius: 70 },
    resetProps() { destructibles.forEach((p) => { p.alive = true; p.mesh.visible = true; }); }
  };
}
