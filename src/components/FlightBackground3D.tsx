import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAircraft } from './flight3d/buildAircraft';

const TRAIL_POINTS = 56;

// Pre-allocated scratch helpers to prevent GC churn in the render loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface ContrailRibbon {
  geometry: THREE.BufferGeometry;
  material: THREE.LineBasicMaterial;
  line: THREE.Line;
  positions: Float32Array;
  initialized: boolean;
}

function createContrail(color: number, opacity: number): ContrailRibbon {
  const positions = new Float32Array(TRAIL_POINTS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  return { geometry, material, line, positions, initialized: false };
}

function pushContrailPoint(ribbon: ContrailRibbon, point: THREE.Vector3) {
  const arr = ribbon.positions;
  if (!ribbon.initialized) {
    for (let i = 0; i < TRAIL_POINTS; i++) {
      arr[i * 3] = point.x;
      arr[i * 3 + 1] = point.y;
      arr[i * 3 + 2] = point.z;
    }
    ribbon.initialized = true;
  } else {
    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      arr[i * 3] = arr[(i - 1) * 3];
      arr[i * 3 + 1] = arr[(i - 1) * 3 + 1];
      arr[i * 3 + 2] = arr[(i - 1) * 3 + 2];
    }
    arr[0] = point.x;
    arr[1] = point.y;
    arr[2] = point.z;
  }
  const attr = ribbon.geometry.getAttribute('position') as THREE.BufferAttribute;
  attr.needsUpdate = true;
}

interface CloudCluster {
  x: number;
  y: number;
  z: number;
  speed: number;
  scale: number;
  driftPhase: number;
  puffs: Array<{ ox: number; oy: number; oz: number; sx: number; sy: number; sz: number; tint: number }>;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeSoftHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 252, 245, 0.72)');
    grad.addColorStop(0.35, 'rgba(255, 232, 214, 0.34)');
    grad.addColorStop(0.7, 'rgba(224, 242, 254, 0.12)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fixed full-viewport 3D motioned light-color mixed flight scene.
 * Sits cleanly behind app content with pointer-events disabled.
 */
export function FlightBackground3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xe3f2fd, 0.0155);

    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      140
    );
    camera.position.set(0, 1.8, 19.5);
    camera.lookAt(0, 0.4, -8);

    // Studio environment reflection map for satin pearl fuselage & glass
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Soft multi-color light studio rig (warm peach sun + cool sky/mint bounce + lavender rim)
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0xfde8dc, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.65);
    keyLight.position.set(16, 18, 14);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbfdbfe, 1.05);
    rimLight.position.set(-18, 9, -12);
    scene.add(rimLight);

    const accentLight = new THREE.DirectionalLight(0xddd6fe, 0.55);
    accentLight.position.set(6, -10, 8);
    scene.add(accentLight);

    // Distant warm sun glow halo in the upper-right sky
    const haloTex = makeSoftHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const sunHalo = new THREE.Sprite(haloMat);
    sunHalo.position.set(16, 10, -40);
    sunHalo.scale.set(34, 34, 1);
    scene.add(sunHalo);

    // Primary hero jet (pearl white with sky-blue & soft coral livery)
    const heroJet = buildAircraft({
      body: 0xf8fbff,
      wing: 0xe2ecf8,
      accentPrimary: 0x3b82f6,
      accentSecondary: 0xfb923c,
    });
    heroJet.group.scale.setScalar(1.05);
    scene.add(heroJet.group);

    const heroTrailL = createContrail(0xffffff, 0.65);
    const heroTrailR = createContrail(0xfff7ed, 0.55);
    scene.add(heroTrailL.line);
    scene.add(heroTrailR.line);

    // Secondary distant jet (soft lavender-periwinkle & mint accents for depth)
    const distantJet = buildAircraft({
      body: 0xfaf8ff,
      wing: 0xe6e8fa,
      accentPrimary: 0x818cf8,
      accentSecondary: 0x38bdf8,
    });
    distantJet.group.scale.setScalar(0.56);
    scene.add(distantJet.group);

    const distTrailL = createContrail(0xe0e7ff, 0.48);
    const distTrailR = createContrail(0xffffff, 0.42);
    scene.add(distTrailL.line);
    scene.add(distTrailR.line);

    // Procedural layered pastel-tinted 3D clouds (InstancedMesh for low draw calls)
    const cloudPalette = [0xffffff, 0xf0f9ff, 0xfff5ed, 0xf3efff, 0xe8faf6];
    const cloudClusters: CloudCluster[] = [];
    const puffSeedCount = 16;
    let totalPuffs = 0;

    for (let i = 0; i < puffSeedCount; i++) {
      const layer = i % 3;
      const puffCount = 4 + (i % 3);
      const puffs: CloudCluster['puffs'] = [];
      for (let p = 0; p < puffCount; p++) {
        const angle = (p / puffCount) * Math.PI * 2;
        const spread = p === 0 ? 0 : 1.05 + ((i * 7 + p * 3) % 5) * 0.22;
        puffs.push({
          ox: Math.cos(angle) * spread,
          oy: (p === 0 ? 0.28 : -0.05) + (((i + p) % 3) - 1) * 0.14,
          oz: Math.sin(angle) * spread * 0.42,
          sx: p === 0 ? 1.5 : 0.9 + ((i + p) % 4) * 0.16,
          sy: p === 0 ? 0.88 : 0.62 + ((i + p) % 3) * 0.1,
          sz: p === 0 ? 1.05 : 0.72 + ((i + p) % 3) * 0.1,
          tint: cloudPalette[(i + p) % cloudPalette.length],
        });
      }
      totalPuffs += puffs.length;
      cloudClusters.push({
        x: -30 + ((i * 4.7) % 60),
        y: layer === 0 ? -5.8 + (i % 3) * 1.1 : layer === 1 ? -1.4 + (i % 4) * 1.6 : 5.2 + (i % 3) * 1.5,
        z: layer === 0 ? -10 - (i % 4) * 2.5 : layer === 1 ? -20 - (i % 4) * 3.5 : -30 - (i % 4) * 3.5,
        speed: layer === 0 ? 1.05 : layer === 1 ? 0.68 : 0.42,
        scale: layer === 0 ? 1.85 : layer === 1 ? 2.15 : 2.6,
        driftPhase: i * 1.15,
        puffs,
      });
    }

    const puffGeo = new THREE.IcosahedronGeometry(1, 2);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.74,
    });
    const cloudMesh = new THREE.InstancedMesh(puffGeo, puffMat, totalPuffs);
    cloudMesh.frustumCulled = false;

    let idx = 0;
    for (const cluster of cloudClusters) {
      for (const puff of cluster.puffs) {
        _color.setHex(puff.tint);
        cloudMesh.setColorAt(idx, _color);
        idx++;
      }
    }
    if (cloudMesh.instanceColor) cloudMesh.instanceColor.needsUpdate = true;
    scene.add(cloudMesh);

    // Subtle floating pastel sky-light motes for airy 3D parallax
    const moteCount = 48;
    const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    moteMesh.frustumCulled = false;
    const moteData = Array.from({ length: moteCount }, (_, i) => ({
      x: ((i * 9.31) % 44) - 22,
      y: ((i * 6.17) % 20) - 9,
      z: -6 - ((i * 4.7) % 28),
      speed: 0.35 + (i % 5) * 0.14,
      phase: i * 0.85,
      scale: 0.55 + (i % 4) * 0.25,
    }));
    const moteColors = [0xffffff, 0xe0f2fe, 0xfde68a, 0xddd6fe, 0xccfbf1];
    moteData.forEach((_, i) => {
      _color.setHex(moteColors[i % moteColors.length]);
      moteMesh.setColorAt(i, _color);
    });
    if (moteMesh.instanceColor) moteMesh.instanceColor.needsUpdate = true;
    scene.add(moteMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax target (subtle camera sway)
    let pointerX = 0;
    let pointerY = 0;
    let camX = 0;
    let camY = 1.8;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Position evaluation helpers (zero allocations)
    function evalHeroPath(time: number, out: THREE.Vector3) {
      const s = time * 0.24;
      out.set(
        Math.sin(s) * 12.8 - 1.2,
        Math.sin(s * 2.0 + 0.5) * 2.3 + 1.5,
        Math.cos(s) * 5.2 - 11.5
      );
    }

    function evalDistantPath(time: number, out: THREE.Vector3) {
      const s = time * 0.16 + 2.4;
      out.set(
        -Math.cos(s) * 19.5,
        Math.sin(s * 1.4) * 2.8 + 5.6,
        Math.sin(s) * 6.5 - 24.5
      );
    }

    let elapsed = 2.6; // Start at an appealing diagonal flying pose
    let lastTime = performance.now();
    let frameId = 0;
    let disposed = false;

    function updateScene(dt: number) {
      elapsed += dt;

      // Update Hero Jet along sweeping curved path with natural banking
      evalHeroPath(elapsed, _vecA);
      evalHeroPath(elapsed + 0.18, _vecB);
      heroJet.group.position.copy(_vecA);
      _lookTarget.copy(_vecB);
      heroJet.group.lookAt(_lookTarget);
      heroJet.group.rotateZ(Math.sin(elapsed * 0.48) * 0.32 - 0.18);

      heroJet.group.updateMatrixWorld(true);
      heroJet.leftWingtip.getWorldPosition(_vecA);
      heroJet.rightWingtip.getWorldPosition(_vecB);
      pushContrailPoint(heroTrailL, _vecA);
      pushContrailPoint(heroTrailR, _vecB);

      // Update Distant Jet along opposing upper sky arc
      evalDistantPath(elapsed, _vecA);
      evalDistantPath(elapsed + 0.22, _vecB);
      distantJet.group.position.copy(_vecA);
      distantJet.group.lookAt(_vecB);
      distantJet.group.rotateZ(Math.cos(elapsed * 0.3) * 0.22 + 0.12);

      distantJet.group.updateMatrixWorld(true);
      distantJet.leftWingtip.getWorldPosition(_vecA);
      distantJet.rightWingtip.getWorldPosition(_vecB);
      pushContrailPoint(distTrailL, _vecA);
      pushContrailPoint(distTrailR, _vecB);

      // Drift instanced pastel cloud clusters smoothly from left to right
      let cIdx = 0;
      for (const cluster of cloudClusters) {
        cluster.x += cluster.speed * dt;
        if (cluster.x > 34) cluster.x = -34;
        const bob = Math.sin(elapsed * 0.35 + cluster.driftPhase) * 0.22;
        for (const puff of cluster.puffs) {
          _dummy.position.set(
            cluster.x + puff.ox * cluster.scale,
            cluster.y + bob + puff.oy * cluster.scale,
            cluster.z + puff.oz * cluster.scale
          );
          _dummy.rotation.set(0, cluster.driftPhase * 0.2, 0);
          _dummy.scale.set(
            puff.sx * cluster.scale,
            puff.sy * cluster.scale,
            puff.sz * cluster.scale
          );
          _dummy.updateMatrix();
          cloudMesh.setMatrixAt(cIdx, _dummy.matrix);
          cIdx++;
        }
      }
      cloudMesh.instanceMatrix.needsUpdate = true;

      // Drift soft light motes
      for (let i = 0; i < moteCount; i++) {
        const m = moteData[i];
        m.x += m.speed * dt * 1.4;
        if (m.x > 24) m.x = -24;
        _dummy.position.set(
          m.x,
          m.y + Math.sin(elapsed * 0.9 + m.phase) * 0.45,
          m.z
        );
        _dummy.rotation.set(elapsed * 0.4 + m.phase, elapsed * 0.3, 0);
        _dummy.scale.setScalar(m.scale);
        _dummy.updateMatrix();
        moteMesh.setMatrixAt(i, _dummy.matrix);
      }
      moteMesh.instanceMatrix.needsUpdate = true;

      // Soft sun halo breathing
      const haloScale = 34 + Math.sin(elapsed * 0.45) * 1.6;
      sunHalo.scale.set(haloScale, haloScale, 1);

      // Gentle damped camera parallax following pointer
      const targetCamX = pointerX * 1.35;
      const targetCamY = 1.8 - pointerY * 0.75;
      camX = THREE.MathUtils.damp(camX, targetCamX, 2.2, dt);
      camY = THREE.MathUtils.damp(camY, targetCamY, 2.2, dt);
      camera.position.x = camX;
      camera.position.y = camY;
      camera.lookAt(0, 0.4, -8);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    // Seed initial contrails & cloud matrices before first frame
    for (let s = 0; s < 16; s++) {
      updateScene(0.06);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!contextLost) {
        updateScene(dt);
        renderer.render(scene, camera);
      }

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    renderer.render(scene, camera);
    if (!prefersReducedMotion) {
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      heroJet.dispose();
      distantJet.dispose();
      [heroTrailL, heroTrailR, distTrailL, distTrailR].forEach((t) => {
        t.geometry.dispose();
        t.material.dispose();
      });
      puffGeo.dispose();
      puffMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      haloTex.dispose();
      haloMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden sky-pastel-motion"
    >
      {/* Soft luminous layered light-color glow accents */}
      <div className="sky-orb sky-orb-sky" />
      <div className="sky-orb sky-orb-peach" />
      <div className="sky-orb sky-orb-lavender" />
      <div className="sky-orb sky-orb-mint" />

      {/* Three.js 3D flight canvas container */}
      {webglReady ? <div ref={mountRef} className="absolute inset-0 w-full h-full" /> : null}
    </div>
  );
}
