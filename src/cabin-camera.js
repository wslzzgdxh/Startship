import * as THREE from 'three';

// Seats, window and eyelines share ship coordinates, including during separation and roll.
export function createCabinCamera(canvas, invalidate) {
  const camera = new THREE.PerspectiveCamera(70, 1, 0.045, 60000);
  const aim = new THREE.Matrix4(), local = new THREE.Quaternion();
  const parent = new THREE.Quaternion(), head = new THREE.Euler(0, 0, 0, 'YXZ');
  const pivot = new THREE.Vector3();
  let active = false, pointer = null, lastX = 0, lastY = 0, yaw = 0, pitch = 0;
  function release() {
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null;
  }
  function reset() {
    release();
    yaw = pitch = 0;
    invalidate();
  }
  function turn(x, y) {
    yaw = THREE.MathUtils.clamp(yaw + x, -1.48, 1.48);
    pitch = THREE.MathUtils.clamp(pitch + y, -0.98, 0.98);
    invalidate();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    pointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(pointer);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    turn((lastX - e.clientX) * 0.005, (lastY - e.clientY) * 0.005);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, (e) => { if (e.pointerId === pointer) release(); });
  }
  canvas.addEventListener('dblclick', () => { if (active) reset(); });
  canvas.addEventListener('keydown', (e) => {
    if (!active || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Home') reset();
    else turn(e.key === 'ArrowLeft' ? 0.08 : e.key === 'ArrowRight' ? -0.08 : 0,
      e.key === 'ArrowUp' ? 0.08 : e.key === 'ArrowDown' ? -0.08 : 0);
  });
  return {
    camera,
    reset,
    setActive(value) {
      active = value;
      canvas.tabIndex = value ? 0 : -1;
      reset();
    },
    place(ship, pose, exterior) {
      const fov = exterior ? 45 : 70;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      aim.lookAt(pose.eye, pose.target, pose.up);
      local.setFromRotationMatrix(aim);
      head.set(pitch, yaw, 0);
      camera.quaternion.setFromEuler(head).premultiply(local);
      if (exterior) {
        pivot.set(0, 0, pose.eye.distanceTo(pose.target)).applyQuaternion(camera.quaternion).add(pose.target);
        camera.position.copy(pivot);
      } else camera.position.copy(pose.eye);
      ship.localToWorld(camera.position);
      camera.quaternion.premultiply(ship.getWorldQuaternion(parent));
    },
  };
}
