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
controls.minDistance = 8;
controls.maxDistance = 120;

// --- Освещение ---
const ambientLight = new THREE.AmbientLight(0xe4f4ff, 0.8);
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

// --- Математические функции генерации ландшафта ---
function terrainNoise(x, z) {
  const n1 = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 8.0;
  const n2 = Math.sin(x * 0.045 + 1.2) * Math.cos(z * 0.042 + 0.6) * 4.5;
  const n3 = Math.sin(x * 0.09) * Math.sin(z * 0.085) * 2.2;
  const n4 = Math.sin(x * 0.18 + z * 0.1) * 0.8;
  return n1 + n2 + n3 + n4;
}

function riverPathX(z) {
  return Math.sin(z * 0.028) * 32 + Math.sin(z * 0.065) * 12;
}

// Функция определения высоты земли в любой точке (x, z) для ходьбы
function getTerrainHeight(x, z) {
  const dist = Math.sqrt(x * x + z * z);
  const angle = Math.atan2(z, x);

  const coastlineRadius =
    185 +
    Math.sin(angle * 3) * 28 +
    Math.cos(angle * 7 + 1.2) * 20 +
    Math.sin(angle * 11) * 12 +
    Math.cos(angle * 17) * 6;

  if (dist < coastlineRadius) {
    const norm = 1 - dist / coastlineRadius;
    const baseTerrain = Math.pow(norm, 1.2) * 12;
    const centralPlateau = Math.exp(-Math.pow(dist / 85, 2)) * 16;
    const hills = terrainNoise(x, z) * Math.min(1.2, norm * 1.5);
    let y = baseTerrain + centralPlateau + hills;

    if (z > -25 && z < coastlineRadius - 8) {
      const rx = riverPathX(z);
      const distToRiver = Math.abs(x - rx);
      if (distToRiver < 22) {
        const riverFactor = Math.cos((distToRiver / 22) * (Math.PI / 2));
        y -= riverFactor * 6.5;
        if (y < 0.4) y = 0.4;
      }
    }
    return y;
  } else {
    const underwaterDist = dist - coastlineRadius;
    return -Math.min(18, Math.pow(underwaterDist * 0.35, 1.1));
  }
}

// --- Построение меша острова ---
const ISLAND_SIZE = 550;
const SEGMENTS = 200;
const islandGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, SEGMENTS, SEGMENTS);
islandGeo.rotateX(-Math.PI / 2);

const posAttr = islandGeo.attributes.position;
const colors = [];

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

  const y = getTerrainHeight(x, z);
  posAttr.setY(i, y);

  let vertColor = new THREE.Color();
  if (y <= 0.8) {
    vertColor.copy(colorWetSand);
  } else if (y <= 3.2) {
    vertColor.copy(colorSand);
  } else if (y <= 12) {
    const t = (y - 3.2) / 8.8;
    vertColor.copy(colorSand).lerp(colorGrassLow, t);
  } else if (y <= 21) {
    const t = (y - 12) / 9;
    vertColor.copy(colorJungleDense).lerp(colorRockCliff, t * 0.7);
  } else {
    const t = Math.min(1, (y - 21) / 10);
    vertColor.copy(colorRockCliff).lerp(colorRockPeak, t);
  }

  colors.push(vertColor.r, vertColor.g, vertColor.b);

  if (y > 2.6 && y < 19) {
    const rx = riverPathX(z);
    if (Math.abs(x - rx) > 12) {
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

// --- Океан ---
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

// --- Река ---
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

// --- Деревья ---
function createForestInstances(positions) {
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.65, 5, 5);
  trunkGeo.translate(0, 2.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e2e, flatShading: true, roughness: 0.9 });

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

// --- Создание персонажа (Выжившего) ---
const playerGroup = new THREE.Group();

// Тело (рубашка выжившего)
const torsoGeo = new THREE.BoxGeometry(1.0, 1.3, 0.6);
const torsoMat = new THREE.MeshStandardMaterial({ color: 0xc87d46, roughness: 0.8 });
const torso = new THREE.Mesh(torsoGeo, torsoMat);
torso.position.y = 1.75;
torso.castShadow = true;
playerGroup.add(torso);

// Рюкзак за спиной
const backpackGeo = new THREE.BoxGeometry(0.7, 0.9, 0.4);
const backpackMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.9 });
const backpack = new THREE.Mesh(backpackGeo, backpackMat);
backpack.position.set(0, 1.8, -0.45);
backpack.castShadow = true;
playerGroup.add(backpack);

// Голова
const headGeo = new THREE.BoxGeometry(0.65, 0.65, 0.65);
const headMat = new THREE.MeshStandardMaterial({ color: 0xf3be98, roughness: 0.7 });
const head = new THREE.Mesh(headGeo, headMat);
head.position.y = 2.8;
head.castShadow = true;
playerGroup.add(head);

// Волосы/шляпа
const hairGeo = new THREE.BoxGeometry(0.7, 0.25, 0.7);
const hairMat = new THREE.MeshStandardMaterial({ color: 0x3d2817 });
const hair = new THREE.Mesh(hairGeo, hairMat);
hair.position.y = 3.2;
playerGroup.add(hair);

// Левая и правая ноги (с точками вращения в тазу для анимации шага)
const legGeo = new THREE.BoxGeometry(0.38, 1.1, 0.42);
const legMat = new THREE.MeshStandardMaterial({ color: 0x2e4a62, roughness: 0.85 });

const leftLegPivot = new THREE.Group();
leftLegPivot.position.set(-0.28, 1.1, 0);
const leftLeg = new THREE.Mesh(legGeo, legMat);
leftLeg.position.y = -0.55;
leftLeg.castShadow = true;
leftLegPivot.add(leftLeg);
playerGroup.add(leftLegPivot);

const rightLegPivot = new THREE.Group();
rightLegPivot.position.set(0.28, 1.1, 0);
const rightLeg = new THREE.Mesh(legGeo, legMat);
rightLeg.position.y = -0.55;
rightLeg.castShadow = true;
rightLegPivot.add(rightLeg);
playerGroup.add(rightLegPivot);

// Левая и правая руки
const armGeo = new THREE.BoxGeometry(0.3, 1.0, 0.35);
const armMat = new THREE.MeshStandardMaterial({ color: 0xf3be98, roughness: 0.8 });

const leftArmPivot = new THREE.Group();
leftArmPivot.position.set(-0.7, 2.2, 0);
const leftArm = new THREE.Mesh(armGeo, armMat);
leftArm.position.y = -0.5;
leftArm.castShadow = true;
leftArmPivot.add(leftArm);
playerGroup.add(leftArmPivot);

const rightArmPivot = new THREE.Group();
rightArmPivot.position.set(0.7, 2.2, 0);
const rightArm = new THREE.Mesh(armGeo, armMat);
rightArm.position.y = -0.5;
rightArm.castShadow = true;
rightArmPivot.add(rightArm);
playerGroup.add(rightArmPivot);

// Начальная точка появления: песчаный пляж острова
const startX = 60;
const startZ = 120;
playerGroup.position.set(startX, getTerrainHeight(startX, startZ), startZ);
scene.add(playerGroup);

// Позиционируем камеру сразу за спиной игрока
camera.position.set(startX, playerGroup.position.y + 14, startZ + 24);
controls.target.copy(playerGroup.position);
controls.target.y += 2;

// --- Обработка ввода (W, A, S, D, Shift) ---
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  shift: false
};

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keys.forward = true;
  if (code === 'KeyS' || code === 'ArrowDown') keys.backward = true;
  if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
  if (code === 'ShiftLeft' || code === 'ShiftRight') keys.shift = true;
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keys.forward = false;
  if (code === 'KeyS' || code === 'ArrowDown') keys.backward = false;
  if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
  if (code === 'ShiftLeft' || code === 'ShiftRight') keys.shift = false;
});

// --- Адаптация экрана ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// --- Анимационный цикл и логика перемещения ---
const clock = new THREE.Clock();
let walkCycle = 0;

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  const elapsedTime = clock.getElapsedTime();

  // Движение персонажа
  const moveSpeed = keys.shift ? 24 : 12;
  const inputVector = new THREE.Vector2(0, 0);

  if (keys.forward) inputVector.y += 1;
  if (keys.backward) inputVector.y -= 1;
  if (keys.left) inputVector.x -= 1;
  if (keys.right) inputVector.x += 1;

  const isMoving = inputVector.lengthSq() > 0;

  if (isMoving) {
    inputVector.normalize();

    // Направление движения с учётом угла текущей камеры
    const camEuler = new THREE.Euler(0, camera.rotation.y, 0, 'YXZ');
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(camEuler);
    const right = new THREE.Vector3(1, 0, 0).applyEuler(camEuler);

    const moveDirection = new THREE.Vector3()
      .addScaledVector(forward, inputVector.y)
      .addScaledVector(right, inputVector.x)
      .normalize();

    // Смещение координат игрока
    playerGroup.position.x += moveDirection.x * moveSpeed * delta;
    playerGroup.position.z += moveDirection.z * moveSpeed * delta;

    // Плавный поворот персонажа в сторону ходьбы
    const targetAngle = Math.atan2(moveDirection.x, moveDirection.z);
    playerGroup.rotation.y = targetAngle;

    // Анимация ног и рук
    walkCycle += delta * (keys.shift ? 14 : 9);
    const limbAngle = Math.sin(walkCycle) * 0.65;
    leftLegPivot.rotation.x = limbAngle;
    rightLegPivot.rotation.x = -limbAngle;
    leftArmPivot.rotation.x = -limbAngle;
    rightArmPivot.rotation.x = limbAngle;
  } else {
    // Возвращение конечностей в исходную стойку
    leftLegPivot.rotation.x = THREE.MathUtils.lerp(leftLegPivot.rotation.x, 0, 0.15);
    rightLegPivot.rotation.x = THREE.MathUtils.lerp(rightLegPivot.rotation.x, 0, 0.15);
    leftArmPivot.rotation.x = THREE.MathUtils.lerp(leftArmPivot.rotation.x, 0, 0.15);
    rightArmPivot.rotation.x = THREE.MathUtils.lerp(rightArmPivot.rotation.x, 0, 0.15);
  }

  // Привязка высоты персонажа к рельефу острова (не проваливается сквозь землю)
  const groundY = getTerrainHeight(playerGroup.position.x, playerGroup.position.z);
  playerGroup.position.y = Math.max(groundY, 0.6); // Если зашёл глубоко в воду — идёт по дну

  // Плавное следование камеры за персонажем
  const targetCameraLookAt = new THREE.Vector3(
    playerGroup.position.x,
    playerGroup.position.y + 2.0,
    playerGroup.position.z
  );

  const cameraOffset = camera.position.clone().sub(controls.target);
  controls.target.copy(targetCameraLookAt);
  camera.position.copy(targetCameraLookAt).add(cameraOffset);

  // Колебания воды океана
  ocean.position.y = 1.0 + Math.sin(elapsedTime * 1.2) * 0.12;

  controls.update();
  renderer.render(scene, camera);
}

animate();
