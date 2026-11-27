import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface StudioSceneController {
  setScrollProgress: (progress: number) => void;
  setPointer: (nx: number, ny: number) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

// Module-scope reusable math helpers (zero GC in animation loop)
const _targetPos = new THREE.Vector3();
const _targetRot = new THREE.Euler();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createFrameTexture(label: string, accentHex: string, tc: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep studio frame backdrop
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#140c0d');
    grad.addColorStop(0.55, '#0b090a');
    grad.addColorStop(1, '#181113');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    // Subtle cinema waveform / grid lines
    ctx.strokeStyle = 'rgba(236, 230, 223, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, 296);
      ctx.stroke();
    }

    // Rule-of-thirds & safe frame marks
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 472, 280);

    // Corner viewfinder ticks
    ctx.strokeStyle = '#e3a83b';
    ctx.lineWidth = 3;
    const m = 34;
    const l = 22;
    ctx.beginPath();
    ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
    ctx.moveTo(512 - m - l, m); ctx.lineTo(512 - m, m); ctx.lineTo(512 - m, m + l);
    ctx.moveTo(m, 320 - m - l); ctx.lineTo(m, 320 - m); ctx.lineTo(m + l, 320 - m);
    ctx.moveTo(512 - m - l, 320 - m); ctx.lineTo(512 - m, 320 - m); ctx.lineTo(512 - m, 320 - m - l);
    ctx.stroke();

    // Waveform bars along lower third
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 44; i++) {
      const h = 10 + Math.abs(Math.sin(i * 0.55) * 28 + Math.cos(i * 1.1) * 14);
      ctx.fillRect(44 + i * 9.6, 250 - h / 2, 5, h);
    }

    // Label + Timecode
    ctx.fillStyle = '#f0eae3';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(label, 44, 72);

    ctx.fillStyle = '#e3a83b';
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.fillText(tc, 44, 98);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function initStudioScene(container: HTMLElement): StudioSceneController {
  const noopController: StudioSceneController = {
    setScrollProgress: () => {},
    setPointer: () => {},
    setPaused: () => {},
    dispose: () => {},
  };

  const isSoftwareGl = detectSoftwareGl();
  let renderer: THREE.WebGLRenderer | null = null;
  const disposables: Array<{ dispose: () => void }> = [];

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });

    const activeRenderer = renderer;
    activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
    activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    activeRenderer.toneMappingExposure = 1.18;
    activeRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    activeRenderer.shadowMap.enabled = !isSoftwareGl;
    activeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    activeRenderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    activeRenderer.domElement.style.width = '100%';
    activeRenderer.domElement.style.height = '100%';
    activeRenderer.domElement.style.display = 'block';
    container.appendChild(activeRenderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060506, 0.042);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 8.4);

    // Mandatory Studio Environment Reflections (RoomEnvironment)
    try {
      const pmremGenerator = new THREE.PMREMGenerator(activeRenderer);
      const roomEnv = new RoomEnvironment();
      const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTex;
      disposables.push(envTex);
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      // Proceed with direct studio lights if PMREM fails on restricted WebGL drivers
    }

  // Warm/Cool 3-Point Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x6fb7dc, 0x26090b, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe1c2, 2.4);
  keyLight.position.set(5, 6, 6);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const crimsonRim = new THREE.PointLight(0xd12c32, 16, 18, 1.6);
  crimsonRim.position.set(-4.5, -1.8, 3.2);
  scene.add(crimsonRim);

  const goldAccentLight = new THREE.PointLight(0xe3a83b, 12, 16, 1.6);
  goldAccentLight.position.set(4.2, 2.4, 2.5);
  scene.add(goldAccentLight);

  const cyanRim = new THREE.PointLight(0x4eb5e6, 7, 14, 1.8);
  cyanRim.position.set(-3.5, 3.5, -2.5);
  scene.add(cyanRim);

  // Materials (varied roughness >= 0.25 & metalness across adjacent parts)
  const anodizedBlackMat = new THREE.MeshStandardMaterial({
    color: 0x161213,
    roughness: 0.42,
    metalness: 0.85,
  });

  const matteCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x0d0b0c,
    roughness: 0.78,
    metalness: 0.22,
  });

  const goldRingMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3a83b,
    roughness: 0.22,
    metalness: 0.94,
    clearcoat: 0.4,
  });

  const crimsonRingMat = new THREE.MeshPhysicalMaterial({
    color: 0xb92228,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.6,
  });

  const irisBladeMat = new THREE.MeshStandardMaterial({
    color: 0x262123,
    roughness: 0.52,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });

  const opticalGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeeff,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.54,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.88,
    thickness: 0.9,
    attenuationColor: new THREE.Color(0x4eb5e6),
    attenuationDistance: 3.5,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 1.0,
  });

  // ===== COMPOSITE 10-PART PROCEDURAL CINEMA LENS & EDITING RIG =====
  const rigGroup = new THREE.Group();
  scene.add(rigGroup);

  const lensAssembly = new THREE.Group();
  rigGroup.add(lensAssembly);

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  track(anodizedBlackMat);
  track(matteCarbonMat);
  track(goldRingMat);
  track(crimsonRingMat);
  track(irisBladeMat);
  track(opticalGlassMat);

  // 1. Primary Silhouette: Turned Cinema Barrel (LatheGeometry)
  const barrelProfile = [
    new THREE.Vector2(1.05, -1.2),
    new THREE.Vector2(1.18, -1.1),
    new THREE.Vector2(1.18, -0.45),
    new THREE.Vector2(1.32, -0.35),
    new THREE.Vector2(1.32, 0.35),
    new THREE.Vector2(1.42, 0.48),
    new THREE.Vector2(1.42, 0.95),
    new THREE.Vector2(1.25, 0.95),
    new THREE.Vector2(1.22, 0.45),
    new THREE.Vector2(0.95, 0.1),
    new THREE.Vector2(0.95, -1.2),
  ];
  const barrelGeo = track(new THREE.LatheGeometry(barrelProfile, 56));
  barrelGeo.rotateX(Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, anodizedBlackMat);
  lensAssembly.add(barrelMesh);

  // 2. Rear Mount Collar (Matte Carbon contrast)
  const rearCollarGeo = track(new THREE.CylinderGeometry(1.08, 1.02, 0.48, 48));
  rearCollarGeo.rotateX(Math.PI / 2);
  const rearCollar = new THREE.Mesh(rearCollarGeo, matteCarbonMat);
  rearCollar.position.z = -1.25;
  lensAssembly.add(rearCollar);

  // 3. Pharaonic Gold Focus Gear Ring + 48 Instanced Gear Teeth
  const focusRingGeo = track(new THREE.TorusGeometry(1.36, 0.07, 16, 64));
  const focusRing = new THREE.Mesh(focusRingGeo, goldRingMat);
  focusRing.position.z = 0.05;
  lensAssembly.add(focusRing);

  const toothCount = 48;
  const toothGeo = track(new THREE.BoxGeometry(0.055, 0.08, 0.24));
  const teethMesh = new THREE.InstancedMesh(toothGeo, goldRingMat, toothCount);
  for (let i = 0; i < toothCount; i++) {
    const angle = (i / toothCount) * Math.PI * 2;
    _dummy.position.set(Math.cos(angle) * 1.4, Math.sin(angle) * 1.4, 0.05);
    _dummy.rotation.set(0, 0, angle);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    teethMesh.setMatrixAt(i, _dummy.matrix);
  }
  teethMesh.instanceMatrix.needsUpdate = true;
  teethMesh.computeBoundingSphere();
  lensAssembly.add(teethMesh);

  // 4. Crimson Aperture Band
  const crimsonBandGeo = track(new THREE.TorusGeometry(1.43, 0.045, 16, 64));
  const crimsonBand = new THREE.Mesh(crimsonBandGeo, crimsonRingMat);
  crimsonBand.position.z = 0.56;
  lensAssembly.add(crimsonBand);

  // 5. Chamfered Cinema Matte Box Frame (ExtrudeGeometry with bevel)
  const hoodShape = new THREE.Shape();
  const hw = 1.65;
  const hh = 1.25;
  hoodShape.moveTo(-hw, -hh);
  hoodShape.lineTo(hw, -hh);
  hoodShape.lineTo(hw, hh);
  hoodShape.lineTo(-hw, hh);
  hoodShape.closePath();

  const hoodHole = new THREE.Path();
  const ihw = 1.38;
  const ihh = 0.98;
  hoodHole.moveTo(-ihw, -ihh);
  hoodHole.lineTo(ihw, -ihh);
  hoodHole.lineTo(ihw, ihh);
  hoodHole.lineTo(-ihw, ihh);
  hoodHole.closePath();
  hoodShape.holes.push(hoodHole);

  const matteBoxGeo = track(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    })
  );
  const matteBox = new THREE.Mesh(matteBoxGeo, matteCarbonMat);
  matteBox.position.z = 0.88;
  lensAssembly.add(matteBox);

  // 6. Front Optical Curved Glass Element
  const glassDomeGeo = track(new THREE.SphereGeometry(1.22, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.34));
  glassDomeGeo.rotateX(Math.PI / 2);
  const glassDome = new THREE.Mesh(glassDomeGeo, opticalGlassMat);
  glassDome.position.z = 0.05;
  glassDome.renderOrder = 2;
  lensAssembly.add(glassDome);

  // 7. Inner 7-Blade Mechanical Iris Diaphragm (InstancedMesh)
  const bladeCount = 7;
  const bladeGeo = track(new THREE.BoxGeometry(0.68, 0.34, 0.018));
  const irisMesh = new THREE.InstancedMesh(bladeGeo, irisBladeMat, bladeCount);
  irisMesh.position.z = 0.32;
  lensAssembly.add(irisMesh);

  function updateIris(openness: number): void {
    const r = 0.56 + openness * 0.34;
    const rotOffset = openness * 0.38;
    for (let i = 0; i < bladeCount; i++) {
      const a = (i / bladeCount) * Math.PI * 2;
      _dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, i * 0.002);
      _dummy.rotation.set(0, 0, a + 0.65 + rotOffset);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      irisMesh.setMatrixAt(i, _dummy.matrix);
    }
    irisMesh.instanceMatrix.needsUpdate = true;
  }
  updateIris(0.45);
  irisMesh.computeBoundingSphere();

  // 8. Orbiting Anamorphic Timeline Frame Plates (3 spatial glass-framed monitors)
  const maxAniso = activeRenderer.capabilities.getMaxAnisotropy();
  const frameConfigs = [
    { label: 'TIMELINE // V2', accent: '#d12c32', tc: '00:00:14:08', pos: new THREE.Vector3(-2.65, 1.35, -1.4), rot: new THREE.Euler(0.12, 0.45, -0.06) },
    { label: 'COLOR // RESOLVE', accent: '#e3a83b', tc: '00:01:02:19', pos: new THREE.Vector3(2.85, -1.2, -1.2), rot: new THREE.Euler(-0.1, -0.48, 0.05) },
    { label: 'AUDIO // FAIRLIGHT', accent: '#4eb5e6', tc: '00:02:08:03', pos: new THREE.Vector3(-2.1, -1.65, -2.1), rot: new THREE.Euler(-0.15, 0.32, 0.08) },
  ];

  const floatingFrames: Array<{ group: THREE.Group; basePos: THREE.Vector3; baseRot: THREE.Euler; phase: number }> = [];
  const framePlateGeo = track(new THREE.PlaneGeometry(1.75, 1.08));
  const frameBorderGeo = track(new THREE.BoxGeometry(1.82, 1.15, 0.03));

  frameConfigs.forEach((cfg, idx) => {
    const fGroup = new THREE.Group();
    const tex = track(createFrameTexture(cfg.label, cfg.accent, cfg.tc, maxAniso));
    const faceMat = track(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.88,
      })
    );
    const faceMesh = new THREE.Mesh(framePlateGeo, faceMat);
    faceMesh.position.z = 0.022;

    const backMesh = new THREE.Mesh(frameBorderGeo, anodizedBlackMat);
    fGroup.add(backMesh, faceMesh);
    fGroup.position.copy(cfg.pos);
    fGroup.rotation.copy(cfg.rot);
    rigGroup.add(fGroup);

    floatingFrames.push({
      group: fGroup,
      basePos: cfg.pos.clone(),
      baseRot: cfg.rot.clone(),
      phase: idx * 2.1,
    });
  });

  // 9. Atmospheric Depth Motes (InstancedMesh particles)
  const moteCount = 65;
  const moteGeo = track(new THREE.OctahedronGeometry(0.025, 0));
  const moteMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe3a83b,
      transparent: true,
      opacity: 0.45,
    })
  );
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  const moteSeeds: Array<{ x: number; y: number; z: number; speed: number; scale: number }> = [];
  for (let i = 0; i < moteCount; i++) {
    const seed = {
      x: (Math.sin(i * 12.9898) * 43758.5453 % 1) * 10 - 5,
      y: (Math.sin(i * 78.233) * 19341.231 % 1) * 7 - 3.5,
      z: -1.5 - Math.abs((Math.sin(i * 39.123) * 9123.45) % 1) * 5,
      speed: 0.25 + (i % 5) * 0.08,
      scale: 0.6 + (i % 4) * 0.28,
    };
    moteSeeds.push(seed);
    _dummy.position.set(seed.x, seed.y, seed.z);
    _dummy.scale.setScalar(seed.scale);
    _dummy.updateMatrix();
    motesMesh.setMatrixAt(i, _dummy.matrix);
  }
  motesMesh.instanceMatrix.needsUpdate = true;
  motesMesh.computeBoundingSphere();
  scene.add(motesMesh);

  if (!isSoftwareGl) {
    activeRenderer.compile(scene, camera);
  }

  // Interactive & Scroll State
  let scrollProgress = 0;
  let smoothScroll = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let paused = false;
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  function afterDraw(cb: () => void): void {
    const gl = activeRenderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      let polls = 0;
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED && polls++ < 25) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function stepFrame(now: number): void {
    if (disposed) return;
    const rawDelta = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));

    if (!paused) {
      elapsed += dt;
    }

    smoothScroll = THREE.MathUtils.damp(smoothScroll, scrollProgress, 5.5, dt);
    smoothPtrX = THREE.MathUtils.damp(smoothPtrX, pointerX, 6.0, dt);
    smoothPtrY = THREE.MathUtils.damp(smoothPtrY, pointerY, 6.0, dt);

    // Choreographed Scroll Camera & Rig Trajectory across 4 Chapters
    const isNarrow = (container.clientWidth || window.innerWidth) < 960;
    const baseHeroX = isNarrow ? 0 : 0.72;

    // Interpolate X/Y/Z smoothly across scrollProgress
    const p = smoothScroll;
    const rigX =
      p < 0.3
        ? THREE.MathUtils.lerp(baseHeroX, isNarrow ? 0 : -1.55, p / 0.3)
        : p < 0.7
        ? THREE.MathUtils.lerp(isNarrow ? 0 : -1.55, isNarrow ? 0 : 1.5, (p - 0.3) / 0.4)
        : THREE.MathUtils.lerp(isNarrow ? 0 : 1.5, 0, (p - 0.7) / 0.3);

    const rigY = Math.sin(p * Math.PI * 2) * 0.25 + (isNarrow ? 0.4 : 0);
    const rigZ = THREE.MathUtils.lerp(0.2, -2.4, Math.sin(p * Math.PI)) - (isNarrow ? 1.2 : 0);

    _targetPos.set(rigX + smoothPtrX * 0.22, rigY + smoothPtrY * 0.16, rigZ);
    rigGroup.position.lerp(_targetPos, 1 - Math.exp(-7 * dt));

    // Lens angle responds to scroll + cursor
    _targetRot.set(
      smoothPtrY * -0.26 + Math.sin(p * Math.PI * 2) * 0.25 + 0.08,
      -0.38 + p * 1.45 + smoothPtrX * 0.38,
      Math.sin(elapsed * 0.35) * 0.04
    );
    rigGroup.rotation.x = THREE.MathUtils.damp(rigGroup.rotation.x, _targetRot.x, 6, dt);
    rigGroup.rotation.y = THREE.MathUtils.damp(rigGroup.rotation.y, _targetRot.y, 6, dt);
    rigGroup.rotation.z = THREE.MathUtils.damp(rigGroup.rotation.z, _targetRot.z, 6, dt);

    // Focus ring + iris blades animate smoothly with scroll & cursor distance
    const focusSpin = p * Math.PI * 2 + smoothPtrX * 0.4;
    teethMesh.rotation.z = focusSpin;
    focusRing.rotation.z = focusSpin;
    const pointerMagnitude = Math.min(1, Math.hypot(smoothPtrX, smoothPtrY));
    const irisOpenness = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(p * Math.PI * 3)) + pointerMagnitude * 0.2;
    updateIris(Math.min(1, irisOpenness));

    // Orbiting cinema frames gently float & expand with scroll
    const spread = 1 + p * 0.42;
    for (let i = 0; i < floatingFrames.length; i++) {
      const f = floatingFrames[i];
      const bob = Math.sin(elapsed * 0.9 + f.phase) * 0.12;
      f.group.position.set(
        f.basePos.x * spread + smoothPtrX * 0.12,
        f.basePos.y * spread + bob + smoothPtrY * 0.1,
        f.basePos.z
      );
      f.group.rotation.y = f.baseRot.y + Math.sin(elapsed * 0.4 + f.phase) * 0.08 + smoothPtrX * 0.15;
    }

    // Subtle atmospheric motes drift
    if (!paused) {
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        _dummy.position.set(
          s.x + Math.sin(elapsed * s.speed + i) * 0.25,
          ((s.y + elapsed * s.speed * 0.25 + 3.5) % 7) - 3.5,
          s.z
        );
        _dummy.rotation.set(elapsed * 0.3, elapsed * 0.4, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        motesMesh.setMatrixAt(i, _dummy.matrix);
      }
      motesMesh.instanceMatrix.needsUpdate = true;
    }

    _lookTarget.set(smoothPtrX * 0.15, smoothPtrY * 0.12, 0);
    camera.lookAt(_lookTarget);

    activeRenderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(() => stepFrame(performance.now()));
    } else {
      frameId = requestAnimationFrame(stepFrame);
    }
  }

  function handleResize(): void {
    if (disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    activeRenderer.setSize(w, h);
    activeRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  function handleContextLost(e: Event): void {
    e.preventDefault();
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }

  function handleContextRestored(): void {
    lastTime = performance.now();
    if (!isSoftwareGl) {
      frameId = requestAnimationFrame(stepFrame);
    }
  }

  window.addEventListener('resize', handleResize, { passive: true });
  activeRenderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  activeRenderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  if (isSoftwareGl) {
    activeRenderer.render(scene, camera);
    afterDraw(() => stepFrame(performance.now()));
  } else {
    frameId = requestAnimationFrame(stepFrame);
  }

  return {
    setScrollProgress: (val: number) => {
      scrollProgress = Math.max(0, Math.min(1, val));
    },
    setPointer: (nx: number, ny: number) => {
      pointerX = Math.max(-1, Math.min(1, nx));
      pointerY = Math.max(-1, Math.min(1, ny));
    },
    setPaused: (val: boolean) => {
      paused = val;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      activeRenderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      activeRenderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposables.forEach((d) => d.dispose());
      activeRenderer.dispose();
      activeRenderer.domElement.remove();
    },
  };
  } catch {
    disposables.forEach((d) => {
      try {
        d.dispose();
      } catch {
        // ignore cleanup failure
      }
    });
    if (renderer) {
      try {
        renderer.dispose();
        renderer.domElement.remove();
      } catch {
        // ignore cleanup failure
      }
    }
    return noopController;
  }
}
