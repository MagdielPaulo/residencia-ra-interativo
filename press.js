// Visualizador 3D da Mini Prensa. O mesmo componente é usado na página inicial,
// no tour, no guia 3D do simulador e na página da Mini Prensa.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STEPS, PART_INFO } from './data.js';

let modelPromise = null;
function loadModel() {
  if (!modelPromise) modelPromise = new GLTFLoader().loadAsync(`assets/models/mini-prensa.glb?v=${MODEL_VERSION}`).then((g) => g.scene);
  return modelPromise;
}

// Troque este número sempre que o modelo 3D mudar, para o navegador baixar o arquivo novo.
const MODEL_VERSION = '2026-12-11.2';

const PART_STEP = {};
STEPS.forEach((s) => s.parts.forEach((p) => { PART_STEP[p] = s.n; }));

// Para onde cada peça se afasta na vista explodida (frente do modelo = +X).
const EXPLODE = {
  base: [0, -0.07, 0],
  suporte_c: [-0.07, 0.01, 0],
  engrenagem: [0.1, 0, 0],
  cremalheira: [0, 0.085, 0],
  tampa_frontal: [0.17, 0, 0],
  manivela: [0.24, 0.03, 0],
  pegador: [0.31, 0.03, 0],
  porca_1: [-0.07, 0.075, 0],
  porca_2: [-0.07, 0.075, 0],
  parafuso_tampa_1: [0.235, 0, 0],
  parafuso_tampa_2: [0.235, 0, 0],
  parafuso_tampa_3: [0.235, 0, 0],
  parafuso_tampa_4: [0.235, 0, 0],
  parafuso_manivela: [0.3, 0.03, 0],
  parafuso_pegador: [0.19, 0.03, 0],
};

// De onde a peça chega quando o passo começa (se não estiver aqui, vem pelo mesmo caminho da vista explodida).
// O último parafuso entra por trás da ponta da manivela.
const ENTER = {
  parafuso_pegador: [-0.05, 0, 0],
};

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export async function createPressView(container, opts = {}) {
  const o = {
    orbit: true, autoRotate: false, ghosts: true, hover: false, step: 6,
    camera: [0.56, 0.24, 0.3], target: [0, 0.02, 0], fov: 30, zoom: true, ...opts,
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov, 1, 0.01, 10);
  camera.position.set(...o.camera);

  scene.add(new THREE.HemisphereLight(0xdfefff, 0x1a2a3a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(0.6, 1.0, 0.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fc4ff, 1.4);
  rim.position.set(-0.8, 0.5, -0.6);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.42),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.071;
  scene.add(floor);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.17, 0.172, 96),
    new THREE.MeshBasicMaterial({ color: 0x3dd68c, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.07;
  scene.add(ring);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...o.target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = o.zoom;
  controls.enableRotate = o.orbit;
  controls.minDistance = 0.22;
  controls.maxDistance = 0.9;
  controls.autoRotate = o.autoRotate;
  controls.autoRotateSpeed = 1.1;
  controls.update();

  const src = await loadModel();
  const root = new THREE.Group();
  root.position.y = -0.07;
  scene.add(root);

  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x8fd0ff, transparent: true, opacity: 0.12, depthWrite: false, roughness: 1,
  });
  const parts = {};
  const meshes = [];
  src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((m) => {
    const mesh = new THREE.Mesh(m.geometry, m.material.clone());
    mesh.name = m.name;
    mesh.material.transparent = true;
    const ghost = new THREE.Mesh(m.geometry, ghostMat);
    ghost.renderOrder = 2;
    root.add(mesh, ghost);
    parts[m.name] = {
      mesh, ghost, step: PART_STEP[m.name] || 1,
      dir: new THREE.Vector3(...(EXPLODE[m.name] || [0, 0, 0])),
      enter: new THREE.Vector3(...(ENTER[m.name] || EXPLODE[m.name] || [0, 0, 0])),
      anim: 1, // 1 = no lugar
    };
  });

  let step = o.step;
  let explode = 0;
  let ghosts = o.ghosts;
  let highlightUntil = 0;
  let hoverName = null;

  function applyVisibility() {
    Object.values(parts).forEach((p) => {
      const visible = p.step <= step;
      p.mesh.visible = visible;
      p.ghost.visible = !visible && ghosts;
    });
  }

  function setStep(n, animate = true) {
    if (n === step) return;
    const prev = step;
    step = Math.max(0, Math.min(STEPS.length, n));
    Object.values(parts).forEach((p) => {
      if (animate && p.step <= step && p.step > prev) p.anim = 0;
      if (p.step > step) p.anim = 1;
    });
    highlightUntil = performance.now() + 2600;
    applyVisibility();
  }

  function frame(now) {
    Object.values(parts).forEach((p) => {
      if (p.anim < 1) p.anim = Math.min(1, p.anim + 0.022);
      const t = easeOut(p.anim);
      p.mesh.position.copy(p.dir).multiplyScalar(explode).addScaledVector(p.enter, (1 - t) * 1.6);
      p.ghost.position.copy(p.dir).multiplyScalar(explode);
      p.mesh.material.opacity = 0.25 + 0.75 * t;

      const current = p.step === step;
      const pulse = now < highlightUntil ? 0.16 + 0.1 * Math.sin(now / 120) : 0.05;
      const glow = p.mesh.name === hoverName ? 0.32 : current ? pulse : 0;
      p.mesh.material.emissive.setRGB(0.24 * glow, 0.84 * glow, 0.55 * glow);
    });
  }

  // destaque e dica das peças ao passar o mouse
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  if (o.hover) {
    renderer.domElement.addEventListener('pointermove', (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(Object.values(parts).filter((p) => p.mesh.visible).map((p) => p.mesh))[0];
      hoverName = hit ? hit.object.name : null;
      if (o.onHover) o.onHover(hoverName ? { key: hoverName, ...PART_INFO[hoverName], step: parts[hoverName].step } : null, e.clientX - r.left, e.clientY - r.top);
    });
    renderer.domElement.addEventListener('pointerleave', () => { hoverName = null; if (o.onHover) o.onHover(null); });
  }

  function resize() {
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // só desenha quando está na tela
  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(container);
  renderer.setAnimationLoop((now) => {
    if (!visible || container.offsetParent === null) return;
    controls.update();
    frame(now);
    renderer.render(scene, camera);
  });

  applyVisibility();

  return {
    setStep,
    getStep: () => step,
    setExplode: (v) => { explode = v * 1.0; },
    setGhosts: (v) => { ghosts = v; applyVisibility(); },
    setAutoRotate: (v) => { controls.autoRotate = v; },
    camera, controls, renderer,
  };
}
