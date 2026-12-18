import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Инициализация сцены, камеры и рендера ---
const container = document.getElementById('canvas-container');

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x9ee1fc);
scene.background = skyColor;
scene.fog = new THREE.FogExp2(0x9ee1fc, 0.0012);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  1,
  3000
);
// Ракурс на просторный остров-симулятор
camera.position.set(240, 140, 260);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.02; // Не опускаться под воду
controls.minDistance = 30;
controls.maxDistance = 800;
controls.target.set(0, 10, 0);

// --- Освещение ---
const ambientLight = new THREE.AmbientLight(0xe4f4ff, 0.75);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff7e8, 1.4);
sunLight.position.set(250, 280, 180);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 800;
const d = 260;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3d6642, 0.4);
scene.add(hemiLight);

// --- Генерация масштабного острова (Симулятор) ---
// Размер сетки увеличен для масштабного мира
const ISLAND_SIZE = 550;
const SEGMENTS = 200;
const islandGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, SEGMENTS, SEGMENTS);
islandGeo.rotateX(-Math.PI / 2);

const posAttr = islandGeo.attributes.position;
const colors = [];

// Многослойный шум ландшафта для оврагов, гряд и холмов
function terrainNoise(x, z) {
  const n1 = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 8.0;
  const n2 = Math.sin(x * 0.045 + 1.2) * Math.cos(z * 0.042 + 0.6) * 4.5;
  const n3 = Math.sin(x * 0.09) * Math.sin(z * 0.085) * 2.2;
  const n4 = Math.sin(x * 0.18 + z * 0.1) * 0.8;
  return n1 + n2 + n3 + n4;
}

// Форма извилистой реки
function riverPathX(z) {
  return Math.sin(z * 0.028) * 32 + Math.sin(z * 0.065) * 12;
}

// Палитра природных зон острова
const colorDeepWater = new THREE.Color(0x138b94);
const colorWetSand = new THREE.Color(0xdfbe7e);
const colorSand = new THREE.Color(0xf2dc9b);
const colorGrassLow = new THREE.Color(0x489436);
const colorJungleDense = new THREE.Color(0x28631e);
const colorRockCliff = new THREE.Color(0x6b665c);
const colorRockPeak = new THREE.Color(0x8a8479);

const treePositions = [];

for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);

  const dist = Math.sqrt(x * x + z * z);
  const angle = Math.atan2(z, x);

  // Изрезанный естественный контур побережья большого острова
  const coastlineRadius =
    185 +
    Math.sin(angle * 3) * 28 +
    Math.cos(angle * 7 + 1.2) * 20 +
    Math.sin(angle * 11) * 12 +
    Math.cos(angle * 17) * 6;

  let y = 0;

  if (dist < coastlineRadius) {
    const norm = 1 - dist / coastlineRadius;

    // Широкие плато и холмы, при этом гора в центре НЕ увеличена по высоте (до 28–30)
    const baseTerrain = Math.pow(norm, 1.2) * 12;
    const centralPlateau = Math.exp(-Math.pow(dist / 85, 2)) * 16; 
    const hills = terrainNoise(x, z) * Math.min(1.2, norm * 1.5);

    y = baseTerrain + centralPlateau + hills;

    // Глубокое русло реки, впадающее в океан
    if (z > -25 && z < coastlineRadius - 8) {
      const rx = riverPathX(z);
      const distToRiver = Math.abs(x - rx);
      if (distToRiver < 22) {
        const riverFactor = Math.cos((distToRiver / 22) * (Math.PI / 2));
        y -= riverFactor * 6.5;
        if (y < 0.4) y = 0.4;
      }
    }
  } else {
    // Плавный подводный склон без резких "стен"-срезов
    const underwaterDist = dist - coastlineRadius;
    y = -Math.min(18, Math.pow(underwaterDist * 0.35, 1.1));
  }

  posAttr.setY(i, y);

  // Зональное окрашивание для реализма симулятора
  let vertColor = new THREE.Color();

  if (y <= 0.8) {
    vertColor.copy(colorWetSand);
  } else if (y <= 3.2) {
    vertColor.copy(colorSand);
  } else if (y <= 12) {
    // Плавный переход от пляжа в густую равнину
    const t = (y - 3.2) / 8.8;
    vertColor.copy(colorSand).lerp(colorGrassLow, t);
  } else if (y <= 21) {
    // Густой лес и переход к скалам
    const t = (y - 12) / 9;
    vertColor.copy(colorJungleDense).lerp(colorRockCliff, t * 0.7);
  } else {
    // Скалистые уступы невысокой горы
    const t = Math.min(1, (y - 21) / 10);
    vertColor.copy(colorRockCliff).lerp(colorRockPeak, t);
  }

  colors.push(vertColor.r, vertColor.g, vertColor.b);

  // Густой спавн тропического леса (джунглей) на равнинах и холмах
  if (y > 2.6 && y < 19) {
    const rx = riverPathX(z);
    // Не сажать деревья прямо в воде реки
    if (Math.abs(x - rx) > 12) {
      // Плотные кластеры леса
      const densityNoise = Math.sin(x * 0.05) * Math.cos(z * 0.05);
      if (Math.random() < (densityNoise > 0 ? 0.09 : 0.03)) {
        treePositions.push({ x, y, z });
      }
    }
  }
}

islandGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
islandGeo.computeVertexNormals();

const islandMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.86,
  metalness: 0.04
});

const islandMesh = new THREE.Mesh(islandGeo, islandMat);
islandMesh.receiveShadow = true;
islandMesh.castShadow = true;
scene.add(islandMesh);

// --- Большой океан вокруг острова ---
const oceanGeo = new THREE.PlaneGeometry(1600, 1600);
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x18c4cc,
  transparent: true,
  opacity: 0.84,
  roughness: 0.1,
  metalness: 0.18,
  flatShading: true
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.rotateX(-Math.PI / 2);
ocean.position.y = 1.0;
scene.add(ocean);

// --- Вода реки ---
const riverGeo = new THREE.PlaneGeometry(22, 190, 12, 40);
riverGeo.rotateX(-Math.PI / 2);
const riverMat = new THREE.MeshStandardMaterial({
  color: 0x2ae1e8,
  transparent: true,
  opacity: 0.88,
  roughness: 0.15
});
const river = new THREE.Mesh(riverGeo, riverMat);
river.position.set(0, 1.2, 70);
scene.add(river);

// --- Густые низкополигональные пальмы и деревья ---
function createForestInstances(positions) {
  // Ствол
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.65, 5, 5);
  trunkGeo.translate(0, 2.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e2e, flatShading: true, roughness: 0.9 });

  // Крона
  const leavesGeo = new THREE.ConeGeometry(3.3, 2.8, 6);
  leavesGeo.translate(0, 5.2, 0);
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x1f7823, flatShading: true, roughness: 0.8 });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const leavesMesh = new THREE.InstancedMesh(leavesGeo, leavesMat, positions.length);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  leavesMesh.castShadow = true;

  const dummy = new THREE.Object3D();

  positions.forEach((pos, idx) => {
    const scale = 0.75 + Math.random() * 0.65;
    dummy.position.set(pos.x, pos.y - 0.2, pos.z);
    dummy.rotation.y = Math.random() * Math.PI * 2;
    dummy.rotation.z = (Math.random() - 0.5) * 0.22;
    dummy.rotation.x = (Math.random() - 0.5) * 0.22;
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

createForestInstances(treePositions);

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
  ocean.position.y = 1.0 + Math.sin(elapsedTime * 1.2) * 0.12;

  controls.update();
  renderer.render(scene, camera);
}

animate();
