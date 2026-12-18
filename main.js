import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Инициализация сцены, камеры и рендера ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa5d8f3);
scene.fog = new THREE.FogExp2(0xa5d8f3, 0.0018);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  1,
  2000
);
// Исходный изометрический ракурс, охватывающий весь остров
camera.position.set(220, 180, 250);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.04; // Запрет ухода камеры под воду
controls.minDistance = 30;
controls.maxDistance = 600;
controls.target.set(0, 15, 0);

// --- Освещение ---
const ambientLight = new THREE.AmbientLight(0xdcf0fa, 0.7);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff3db, 1.4);
sunLight.position.set(150, 220, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 600;
const d = 180;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Вспомогательный тёплый отражённый свет
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3d6840, 0.35);
scene.add(hemiLight);

// --- Процедурный остров ---
const ISLAND_SIZE = 320;
const SEGMENTS = 140;
const islandGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, SEGMENTS, SEGMENTS);
islandGeo.rotateX(-Math.PI / 2);

const posAttr = islandGeo.attributes.position;
const colors = [];

// Простая функция шума/синусоид для неровности рельефа и берегов
function terrainNoise(x, z) {
  return (
    Math.sin(x * 0.035) * Math.cos(z * 0.035) * 8 +
    Math.sin(x * 0.08 + 1.2) * Math.cos(z * 0.07 + 0.4) * 4 +
    Math.sin(x * 0.15) * Math.sin(z * 0.14) * 1.5
  );
}

// Русло реки от подножия горы к южному побережью
function riverPathX(z) {
  return Math.sin(z * 0.05) * 18 + Math.sin(z * 0.12) * 6;
}

const colorWater = new THREE.Color(0x18a3a0);
const colorSand = new THREE.Color(0xedd397);
const colorJungle = new THREE.Color(0x387a2d);
const colorRock = new THREE.Color(0x6e685f);
const colorPeak = new THREE.Color(0xa19c93);

const treePositions = [];

for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);

  const distFromCenter = Math.sqrt(x * x + z * z);
  const maxRadius = 120 + Math.sin(Math.atan2(z, x) * 5) * 18 + Math.cos(Math.atan2(z, x) * 9) * 10;

  let y = 0;

  if (distFromCenter < maxRadius) {
    const norm = 1 - distFromCenter / maxRadius;
    // Базовая форма острова + крутая центральная гора
    y = Math.pow(norm, 1.8) * 42 + Math.pow(Math.max(0, 1 - distFromCenter / 55), 2.5) * 55;
    y += terrainNoise(x, z) * Math.min(1, norm * 1.5);

    // Углубление для русла реки
    if (z > -10 && z < maxRadius - 10) {
      const rx = riverPathX(z);
      const distToRiver = Math.abs(x - rx);
      if (distToRiver < 16) {
        const riverDepth = (1 - distToRiver / 16) * 7.5;
        y = Math.max(0.6, y - riverDepth);
      }
    }
  } else {
    // Подводный склон океанического дна
    y = -12 + (maxRadius - distFromCenter) * 0.2;
  }

  posAttr.setY(i, y);

  // Раскраска по высоте и рельефу
  let vertColor = new THREE.Color();
  if (y <= 1.8) {
    vertColor.copy(colorSand);
  } else if (y <= 16) {
    vertColor.copy(colorJungle).lerp(colorSand, Math.max(0, 1 - (y - 1.8) / 3));
  } else if (y <= 42) {
    vertColor.copy(colorJungle).lerp(colorRock, (y - 16) / 26);
  } else {
    vertColor.copy(colorRock).lerp(colorPeak, Math.min(1, (y - 42) / 30));
  }

  colors.push(vertColor.r, vertColor.g, vertColor.b);

  // Сбор позиций для пальм в зоне пляжей и джунглей (вне реки)
  if (y > 2.2 && y < 24 && Math.random() < 0.045) {
    const rx = riverPathX(z);
    if (Math.abs(x - rx) > 12) {
      treePositions.push({ x, y, z });
    }
  }
}

islandGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
islandGeo.computeVertexNormals();

const islandMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.85,
  metalness: 0.05
});

const islandMesh = new THREE.Mesh(islandGeo, islandMat);
islandMesh.receiveShadow = true;
islandMesh.castShadow = true;
scene.add(islandMesh);

// --- Океан ---
const oceanGeo = new THREE.PlaneGeometry(1200, 1200);
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x14b5ba,
  transparent: true,
  opacity: 0.82,
  roughness: 0.15,
  metalness: 0.25,
  flatShading: true
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.rotateX(-Math.PI / 2);
ocean.position.y = 1.0;
scene.add(ocean);

// --- Вода в реке ---
const riverGeo = new THREE.PlaneGeometry(16, 120, 8, 30);
riverGeo.rotateX(-Math.PI / 2);
const riverMat = new THREE.MeshStandardMaterial({
  color: 0x24ccd1,
  transparent: true,
  opacity: 0.85,
  roughness: 0.2
});
const river = new THREE.Mesh(riverGeo, riverMat);
river.position.set(0, 1.3, 45);
scene.add(river);

// --- Низкополигональные пальмы (InstancedMesh для высокой частоты кадров) ---
function createPalmInstances(positions) {
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.6, 5, 5);
  trunkGeo.translate(0, 2.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5a36, flatShading: true, roughness: 0.9 });

  const leavesGeo = new THREE.ConeGeometry(3.2, 2.5, 5);
  leavesGeo.translate(0, 5.5, 0);
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x228b22, flatShading: true, roughness: 0.8 });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const leavesMesh = new THREE.InstancedMesh(leavesGeo, leavesMat, positions.length);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  leavesMesh.castShadow = true;

  const dummy = new THREE.Object3D();

  positions.forEach((pos, idx) => {
    const scale = 0.75 + Math.random() * 0.6;
    dummy.position.set(pos.x, pos.y - 0.2, pos.z);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.rotation.z = (Math.random() - 0.5) * 0.2;
    dummy.rotation.x = (Math.random() - 0.5) * 0.2;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();

    trunkMesh.setMatrixAt(idx, dummy.matrix);
    leavesMesh.setMatrixAt(idx, dummy.matrix);
  });

  trunkMesh.instanceMatrix.needsUpdate = true;
  leavesMesh.instanceMatrix.needsUpdate = true;

  scene.add(trunkMesh);
  scene.add(leavesMesh);
}

createPalmInstances(treePositions);

// --- Адаптация под размер окна ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// --- Анимационный цикл ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const elapsedTime = clock.getElapsedTime();

  // Плавное лёгкое покачивание воды океана
  ocean.position.y = 1.0 + Math.sin(elapsedTime * 1.4) * 0.18;

  controls.update();
  renderer.render(scene, camera);
}

animate();
