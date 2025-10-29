import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { AnaglyphEffect } from 'three/addons/effects/AnaglyphEffect.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'; // <- IMPORT CORRECTO

let renderer, effect, scene, camera, controls;
let mixer = null;
let action = null;
let modelRoot = null;          // personaje (target)
let animSourceRoot = null;     // raíz del FBX de animación (source)
let sourceClip = null;         // clip del Boxing.fbx
const clock = new THREE.Clock();

const container    = document.getElementById('viewer');
const btnReset     = document.getElementById('btnReset');
const btnPlayPause = document.getElementById('btnPlayPause');
const chkAnaglyph  = document.getElementById('chkAnaglyph');
const rngSpeed     = document.getElementById('rngSpeed');

init();
animate();

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  camera.position.set(2.5, 1.8, 3.5);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  effect = new AnaglyphEffect(renderer);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 1.2, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 1.0);
  dir.position.set(5, 8, 5);
  dir.castShadow = true;
  scene.add(dir);

  const grid = new THREE.GridHelper(20, 20, 0x3b82f6, 0x1f2937);
  grid.material.opacity = 0.35;
  grid.material.transparent = true;
  scene.add(grid);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Carga el personaje y la animación
  loadFBXModel('models/fbx/Warrok W Kurniawan.fbx'); // personaje T-pose
  loadFBXAnimation('models/fbx/Boxing.fbx');         // solo animación

  window.addEventListener('resize', onResize);
  onResize();

  btnReset.addEventListener('click', () => {
    controls.reset();
    camera.position.set(2.5, 1.8, 3.5);
    controls.target.set(0, 1.2, 0);
  });

  btnPlayPause.addEventListener('click', () => {
    if (!action) return;
    action.paused = !action.paused;
    btnPlayPause.innerHTML = action.paused
      ? '<i class="bi bi-play-fill"></i> Reanudar'
      : '<i class="bi bi-pause-fill"></i> Pausa';
  });

  rngSpeed.addEventListener('input', () => {
    if (action) action.timeScale = parseFloat(rngSpeed.value);
  });
}

function loadFBXModel(url) {
  const loader = new FBXLoader();
  loader.load(
    url,
    (obj) => {
      modelRoot = obj;
      modelRoot.scale.setScalar(0.01); // ajusta según tu modelo
      modelRoot.traverse((c) => {
        if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; }
      });
      scene.add(modelRoot);
      tryStartAnimation(); // intenta reproducir si ya tenemos el clip
    },
    undefined,
    (err) => console.error('Error cargando modelo (target):', err)
  );
}

function loadFBXAnimation(url) {
  const loader = new FBXLoader();
  loader.load(
    url,
    (obj) => {
      animSourceRoot = obj;
      if (obj.animations && obj.animations.length) {
        sourceClip = obj.animations[0]; // usa primer clip
      } else {
        console.warn('El FBX de animación no contiene clips.');
      }
      tryStartAnimation(); // intenta reproducir si el target ya está
    },
    undefined,
    (err) => console.error('Error cargando animación (source):', err)
  );
}

function tryStartAnimation() {
  if (!modelRoot || !sourceClip) return;

  mixer = new THREE.AnimationMixer(modelRoot);

  let clipToPlay = sourceClip;
  // Retarget por nombres de huesos; si falla, usará el clip original
  try {
    if (SkeletonUtils && SkeletonUtils.retargetClip) {
      clipToPlay = SkeletonUtils.retargetClip(animSourceRoot, modelRoot, sourceClip);
    }
  } catch (e) {
    console.warn('Retarget falló; se reproduce el clip original en el target:', e);
  }

  action = mixer.clipAction(clipToPlay);
  action.reset();
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.clampWhenFinished = false;
  action.enabled = true;
  action.timeScale = parseFloat(rngSpeed.value);
  action.play();
}

function onResize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  effect.setSize(w, h);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (mixer) mixer.update(dt);
  controls.update();
  if (chkAnaglyph.checked) {
    effect.render(scene, camera);
  } else {
    renderer.render(scene, camera);
  }
}
