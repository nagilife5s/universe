// 神目線（宇宙から見る）。いまは土台の確認用に仮の物体を置いている
import { makeLabel } from '../renderer.js';
const THREE = window.THREE;

export function createGodView(stage, el) {
  const view = stage.addView(el);
  const { scene, camera } = view;
  camera.position.set(0, 60, 90);

  const controls = new THREE.OrbitControls(camera, el);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.minDistance = 20;
  controls.maxDistance = 220;
  controls.minPolarAngle = 0.02;            // 真上まで
  controls.maxPolarAngle = Math.PI * 0.49;  // 公転面より下には回り込まない
  controls.addEventListener('change', stage.requestRender);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(6, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd54f })
  );
  sun.add(makeLabel('太陽'));
  scene.add(sun);

  const orbit = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 180 }, (_, i) => {
        const a = (i / 180) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * 50, 0, -Math.sin(a) * 50);
      })
    ),
    new THREE.LineBasicMaterial({ color: 0x8fa2ff })
  );
  scene.add(orbit);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(5, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x3f8cff })
  );
  earth.position.set(50, 0, 0);
  earth.add(makeLabel('地球（仮）'));
  scene.add(earth);

  return { view, controls, sun, earth };
}
