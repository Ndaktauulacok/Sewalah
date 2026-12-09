import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Mount a turntable stage that shows one of several glTF models.
export function mount(canvas, { models, index = 0, onReady, onError, calm = false }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { onError && onError(e); return null; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  camera.position.set(0, 0.55, 4.2);
  camera.lookAt(0, -0.02, 0);

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 4, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2b0, 1.1);
  rim.position.set(-3, 2, -3);
  scene.add(rim);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.75;
  ground.receiveShadow = true;
  scene.add(ground);

  const loader = new GLTFLoader();
  const slots = models.map(() => null);
  const holders = models.map(() => { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; });

  function fit(root) {
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const s = 1.45 / Math.max(size.x, size.y, size.z);
    root.scale.setScalar(s);
    root.position.set(-center.x * s, -box.min.y * s - 0.75, -center.z * s);
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  function load(i) {
    if (slots[i]) return slots[i];
    slots[i] = new Promise((res, rej) => loader.load(models[i], g => { fit(g.scene); holders[i].add(g.scene); res(); }, undefined, rej));
    return slots[i];
  }

  let cur = index, out = -1, t0 = 0, dir = 1, spin = -0.6, raf = 0, alive = true, visible = true;
  const ease = x => 1 - Math.pow(1 - x, 3);

  function resize() {
    const w = canvas.clientWidth || 420, h = canvas.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible && !raf) loop(); });
  io.observe(canvas);

  function loop(now = performance.now()) {
    raf = 0;
    if (!alive || !visible) return;
    if (!calm) spin += 0.006;
    const p = t0 ? Math.min(1, (now - t0) / 750) : 1, e = ease(p);
    holders.forEach((h, i) => {
      if (i === cur) {
        h.visible = true;
        h.position.x = (1 - e) * 2.6 * dir;
        h.rotation.y = spin - (1 - e) * 1.2 * dir;
        h.position.y = calm ? 0 : Math.sin(now / 900) * 0.035;
      } else if (i === out && p < 1) {
        h.visible = true;
        h.position.x = -e * 2.6 * dir;
        h.rotation.y = spin + e * 1.2 * dir;
      } else h.visible = false;
    });
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  load(cur).then(() => { onReady && onReady(); loop(); models.forEach((_, i) => load(i).catch(() => {})); },
                 err => onError && onError(err));

  return {
    show(i, d = 1) {
      if (i === cur) return;
      out = cur; cur = i; dir = d >= 0 ? 1 : -1; t0 = calm ? 0 : performance.now();
      load(i).catch(() => {});
    },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      renderer.dispose(); pmrem.dispose();
    },
  };
}
