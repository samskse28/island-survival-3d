// 1. Создаем 3D-сцену и камеру
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 3.5, 5.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// 2. Свет
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const pointLight = new THREE.PointLight(0xffe5b4, 1.2, 15);
pointLight.position.set(0, 3, 0);
scene.add(pointLight);

// 3. Строим комнату (камеру)
// Пол (серый бетон)
const floorGeo = new THREE.PlaneGeometry(6, 6);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Задняя стена
const wallMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
const backWall = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 0.2), wallMat);
backWall.position.set(0, 1.75, -3);
scene.add(backWall);

// Левая стена
const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.5, 6), wallMat);
leftWall.position.set(-3, 1.75, 0);
scene.add(leftWall);

// Правая стена
const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.5, 6), wallMat);
rightWall.position.set(3, 1.75, 0);
scene.add(rightWall);

// 4. Тюремные решетки (передняя стена)
const barMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.2 });
for (let x = -2.8; x <= 2.8; x += 0.4) {
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.5), barMat);
  bar.position.set(x, 1.75, 3);
  scene.add(bar);
}

// 5. Тюремная кровать
const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 2.2), new THREE.MeshStandardMaterial({ color: 0x222222 }));
bedFrame.position.set(-2, 0.2, -1.5);
scene.add(bedFrame);

const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 2.1), new THREE.MeshStandardMaterial({ color: 0x3b4d61 }));
mattress.position.set(-2, 0.45, -1.5);
scene.add(mattress);

// 6. Персонаж-заключенный в оранжевой робе
const prisoner = new THREE.Group();

// Тело
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9), new THREE.MeshStandardMaterial({ color: 0xff6600 }));
body.position.y = 1.1;
prisoner.add(body);

// Голова
const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), new THREE.MeshStandardMaterial({ color: 0xffccaa }));
head.position.y = 1.75;
prisoner.add(head);

// Ноги
const legMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.7, 0.15), legMat);
leftLeg.position.set(-0.12, 0.35, 0);
prisoner.add(leftLeg);

const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.7, 0.15), legMat);
rightLeg.position.set(0.12, 0.35, 0);
prisoner.add(rightLeg);

prisoner.position.set(0.5, 0, 0);
scene.add(prisoner);

// 7. Адаптация экрана
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 8. Анимация (заключенный немного покачивается)
let clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();
  prisoner.position.y = Math.sin(time * 2) * 0.03;
  controls.update();
  renderer.render(scene, camera);
}
animate();
