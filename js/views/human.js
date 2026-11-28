// 人目線（地上から見る・透明半球を外から）。いまは土台の確認用に仮の物体を置いている
import { makeLabel } from '../renderer.js';
const THREE = window.THREE;

export const DOME_R = 40;

export function createHumanView(stage, el) {
  const view = stage.addView(el);
  const { scene, camera } = view;
  // 観測者の背中側（北）の上空から、南を見下ろす。左が東、右が西
  camera.position.set(0, 55, 105);
  camera.lookAt(0, 8, 0);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(DOME_R, 64),
    new THREE.MeshBasicMaterial({ color: 0x1f3d2b, side: THREE.DoubleSide })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(DOME_R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x9fb4ff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })
  );
  scene.add(dome);

  const rim = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 120 }, (_, i) => {
        const a = (i / 120) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * DOME_R, 0, Math.sin(a) * DOME_R);
      })
    ),
    new THREE.LineBasicMaterial({ color: 0xdfe6ff })
  );
  scene.add(rim);

  // 仮の方位（カメラは北側にいて南を見ている：手前が北、奥が南、左が東、右が西）
  const dirs = [['南', 0, -1], ['北', 0, 1], ['東', -1, 0], ['西', 1, 0]];
  for (const [name, x, z] of dirs) {
    const l = makeLabel(name, 'dir');
    l.position.set(x * (DOME_R + 6), 0, z * (DOME_R + 6));
    scene.add(l);
  }
  return { view };
}
