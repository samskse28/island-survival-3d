import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Инициализация сцены, камеры и рендера ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
// Светлый небесный фон и мягкий горизонт
const skyColor = new THREE.Color(0xb5e2fa);
scene.background = skyColor;
scene.fog = new THREE.FogExp2(0xb5e2fa, 0.0022);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  1,
  1500
);
// Приближенный ракурс: остров занимает большую часть окна, но не выходит за границы
camera.position.set(145, 115, 165);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.03; // Ограничение, чтобы не нырять под воду
controls.minDistance = 25;
controls.maxDistance = 420;
controls.target.set(0, 8, 0);

// --- Освещение ---
const ambientLight = new THREE.AmbientLight(0xe8f4fb, 0.85);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.35);
sunLight.position.set(140, 180, 90);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 500;
const d = 160;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x487346, 0.4);
scene.add(hemiLight);

// --- Процедурный остров ---
const ISLAND_SIZE = 300;
const SEGMENTS = 140;
const islandGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, SEGMENTS, SEGMENTS);
islandGeo.rotateX(-Math.PI / 2);

const posAttr = islandGeo.attributes.position;
const colors = [];

// Неровности для скалистых гребней и сложного рельефа
function terrainNoise(x, z) {
  return (
    Math.sin(x * 0.04) * Math.cos(z * 0.04) * 5 +
    Math.sin(x * 0.08 + 1.2) * Math.cos(z * 0.07 + 0.4) * 3 +
    Math.sin(x * 0.14) * Math.sin(z * 0.15) * 1.4
  );
}

// Извилистое русло реки
function riverPathX(z) {
  return Math.sin(z * 0.05) * 16 + Math.sin(z * 0.11) * 5;
}

// Палитра ландшафта (естественные тропические цвета)
const colorSand = new THREE.Color(0xefd8a2);
const colorJungle = new THREE.Color(0x3a7e2e);
const colorRock = new THREE.Color(0x756f66);
const colorPeak = new THREE.Color(0x9a958c);

const treePositions = [];

for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);

  const distFromCenter = Math.sqrt(x * x + z * z);
  // Неровная береговая линия
  const maxRadius = 112 + Math.sin(Math.atan2(z, x) * 5) * 16 + Math.cos(Math.atan2(z, x) * 9) * 9;

  let y = 0;

  if (distFromCenter < maxRadius) {
    const norm = 1 - distFromCenter / maxRadius;

    // Широкое пологое основание и мягкие скальные вершины вместо острого конуса
    const baseElev = Math.pow(norm, 1.4) * 16;
    const mountainDome = Math.exp(-Math.pow(distFromCenter / 48, 2)) * 18;
    const ridgeNoise = Math.sin(x * 0.06 + z * 0.03) * Math.cos(z * 0.05) * 4.5;

    y = baseElev + mountainDome + ridgeNoise + terrainNoise(x, z) * Math.min(1, norm * 1.4);

    // Плавное русло реки
    if (z > -8 && z < maxRadius - 8) {
      const rx = riverPathX(z);
      const distToRiver = Math.abs(x - rx);
      if (distToRiver < 15) {
        const riverDepth = (1 - distToRiver / 15) * 5.5;
        y = Math.max(0.5, y - riverDepth);
      }
    }
  } else {
    // Дно океана
    y = -10 + (maxRadius - distFromCenter) * 0.22;
  }

  posAttr.setY(i, y);

  // Градиент высот для плоских полигонов
  let vertColor = new THREE.Color();
  if (y <= 1.6) {
    vertColor.copy(colorSand);
  } else if (y <= 11) {
    vertColor.copy(colorJungle).lerp(colorSand, Math.max(0, 1 - (y - 1.6) / 2.5));
  } else if (y <= 24) {
    vertColor.copy(colorJungle).lerp(colorRock, (y - 11) / 13);
  } else {
    vertColor.copy(colorRock).lerp(colorPeak, Math.min(1, (y - 24) / 14));
  }

  colors.push(vertColor.r, vertColor.g, vertColor.b);

  // Распределение пальм на пологой части острова и пляжах
  if (y > 2.0 && y < 16 && Math.random() < 0.048) {
    const rx = riverPathX(z);
    if (Math.abs(x - rx) > 10) {
      treePositions.push({ x, y, z });
    }
  }
}

islandGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
islandGeo.computeVertexNormals();

const islandMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.88,
  metalness: 0.04
});

const islandMesh = new THREE.Mesh(islandGeo, islandMat);
islandMesh.receiveShadow = true;
islandMesh.castShadow = true;
scene.add(islandMesh);

// --- Светлый бирюзовый океан ---
const oceanGeo = new THREE.PlaneGeometry(1000, 1000);
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x22c9cf,
  transparent: true,
  opacity: 0.82,
  roughness: 0.12,
  metalness: 0.15,
  flatShading: true
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.rotateX(-Math.PI / 2);
ocean.position.y = 0.95;
scene.add(ocean);

// --- Вода реки ---
const riverGeo = new THREE.PlaneGeometry(14, 110, 8, 25);
riverGeo.rotateX(-Math.PI / 2);
const riverMat = new THREE.MeshStandardMaterial({
  color: 0x36dfe4,
  transparent: true,
  opacity: 0.88,
  roughness: 0.18
});
const river = new THREE.Mesh(riverGeo, riverMat);
river.position.set(0, 1.15, 42);
scene.add(river);

// --- Пальмы (InstancedMesh) ---
function createPalmInstances(positions) {
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.55, 4.5, 5);
  trunkGeo.translate(0, 2.25, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x765532, flatShading: true, roughness: 0.9 });

  const leavesGeo = new THREE.ConeGeometry(2.9, 2.3, 5);
  leavesGeo.translate(0, 4.8, 0);
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x268e28, flatShading: true, roughness: 0.8 });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const leavesMesh = new THREE.InstancedMesh(leavesGeo, leavesMat, positions.length);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  leavesMesh.castShadow = true;

  const dummy = new THREE.Object3D();

  positions.forEach((pos, idx) => {
    const scale = 0.72 + Math.random() * 0.55;
    dummy.position.set(pos.x, pos.y - 0.15, pos.z);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.rotation.z = (Math.random() - 0.5) * 0.18;
    dummy.rotation.x = (Math.random() - 0.5) * 0.18;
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

// --- Ресайз окна ---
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
  ocean.position.y = 0.95 + Math.sin(elapsedTime * 1.3) * 0.14;

  controls.update();
  renderer.render(scene, camera);
}

animate();
