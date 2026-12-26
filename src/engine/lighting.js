import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export function setupLighting(scene, renderer, camera) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  scene.fog = new THREE.FogExp2(0xbadfff, 0.0036);

  // Daylight Sky Group (Sky Dome + Glowing Sun + Drifting 3D Blocky Clouds)
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);

  const skyGeo = new THREE.SphereGeometry(280, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1e6be8) },
      midColor: { value: new THREE.Color(0x6ec1ff) },
      horizonColor: { value: new THREE.Color(0xe6f4ff) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  skyGroup.add(new THREE.Mesh(skyGeo, skyMat));

  // Glowing Sun Disc & Halo in the sky
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(11, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb })
  );
  sunDisc.position.set(110, 145, -95);
  skyGroup.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(22, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffe89e, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  sunHalo.position.copy(sunDisc.position);
  skyGroup.add(sunHalo);

  // Drifting Roblox-style Volumetric Blocky Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.95, metalness: 0.0,
    transparent: true, opacity: 0.88
  });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const w = 14 + Math.random() * 18;
    const main = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, 8 + Math.random() * 7), cloudMat);
    const puff = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 2.8, 6.5), cloudMat);
    puff.position.set((Math.random() - 0.5) * 4, 2.2, 0);
    cg.add(main, puff);
    cg.position.set((Math.random() - 0.5) * 260, 62 + Math.random() * 24, (Math.random() - 0.5) * 260);
    skyGroup.add(cg);
    clouds.push({ mesh: cg, speed: 1.1 + Math.random() * 1.4 });
  }

  // Atmospheric Sunlight Dust Motes
  const moteCount = 90;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 90;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 14;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff8dc, size: 0.16, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(dustMotes);

  // Daylight Hemisphere + Crisp Sun Shadows
  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x64748b, 1.08);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.05);
  sunLight.position.set(45, 72, 36);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 210;
  const d = 68;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.22,
    0.35,
    0.92
  );
  composer.addPass(bloomPass);

  let useBloom = true;

  return {
    update(dt) {
      if (skyGroup.visible) {
        for (const c of clouds) {
          c.mesh.position.x += c.speed * dt;
          if (c.mesh.position.x > 140) c.mesh.position.x = -140;
        }
      }
      const pos = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        pos[i * 3 + 1] += dt * 0.35;
        if (pos[i * 3 + 1] > 15) pos[i * 3 + 1] = 0.5;
      }
      moteGeo.attributes.position.needsUpdate = true;
    },
    setEnvironmentMode(mode) {
      if (mode === 'CAVE') {
        skyGroup.visible = false;
        moteMat.color.setHex(0x66e0ff);
        scene.background = new THREE.Color(0x06080f);
        scene.fog = new THREE.FogExp2(0x070a14, 0.016);
        scene.environmentIntensity = 0.25;
        hemi.color.setHex(0x526499);
        hemi.groundColor.setHex(0x161224);
        hemi.intensity = 0.72;
        sunLight.intensity = 0.55;
        bloomPass.threshold = 0.68;
        bloomPass.strength = 0.32;
      } else {
        skyGroup.visible = true;
        moteMat.color.setHex(0xfff8dc);
        scene.background = null;
        scene.fog = new THREE.FogExp2(0xbadfff, 0.0036);
        scene.environmentIntensity = 0.55;
        hemi.color.setHex(0xdff2ff);
        hemi.groundColor.setHex(0x64748b);
        hemi.intensity = 0.82;
        sunLight.intensity = 1.45;
        bloomPass.threshold = 0.92;
        bloomPass.strength = 0.22;
      }
    },
    render() {
      if (useBloom) composer.render();
      else renderer.render(scene, camera);
    },
    resize(w, h) {
      composer.setSize(w, h);
    },
    setQuality(level) {
      if (level === 'LOW') {
        useBloom = false;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
        sunLight.castShadow = false;
      } else if (level === 'MED') {
        useBloom = true;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.3));
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      } else {
        useBloom = true;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.85));
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      }
    }
  };
}
