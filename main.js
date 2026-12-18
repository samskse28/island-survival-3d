// 1. Создаём сцену, камеру и рендер
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202020);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 3, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 2. Управление камерой мышкой
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// 3. Освещение
const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(5, 10, 7);
scene.add(dirLight);

// 4. Загрузка 3D-модели камеры из папки models/
const loader = new THREE.GLTFLoader();
loader.load(
  'models/cell.glb',
  function (gltf) {
    const model = gltf.scene;
    scene.add(model);
    console.log('Модель успешно загружена!');
  },
  undefined,
  function (error) {
    console.error('Ошибка загрузки модели:', error);
  }
);

// 5. Адаптация под изменение размера окна
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 6. Главный цикл анимации
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
