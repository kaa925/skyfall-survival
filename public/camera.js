import { menu } from "./menu.js";

export const cam = { yaw: 0, pitch: .59, dist: 10.8 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const zoom = d => cam.dist = clamp(cam.dist + d, 5, 20);
function turn(dx, dy) {
  cam.yaw -= dx * .006;
  cam.pitch = clamp(cam.pitch + dy * .005, .12, 1.35);
}

export function setupCamera(canvas) {
  const pointers = new Map(); // fingers or right mouse button dragging the view
  let pinch = 0;
  canvas.style.touchAction = "none";
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 2) return; // left click = shoot
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0;
  });
  canvas.addEventListener("pointermove", e => {
    const p = pointers.get(e.pointerId);
    if (!p || menu.paused) return;
    if (pointers.size === 1) turn(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2) { // pinch to zoom
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoom((pinch - d) * .04);
      pinch = d;
    }
  });
  const end = e => { pointers.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("wheel", e => { e.preventDefault(); if (!menu.paused) zoom(Math.sign(e.deltaY)); }, { passive: false });
  addEventListener("keydown", e => {
    if (menu.paused) return;
    const k = e.key.toLowerCase();
    if (k === "q") turn(-20, 0);
    if (k === "e") turn(20, 0);
    if (k === "v") Object.assign(cam, { yaw: 0, pitch: .59, dist: 10.8 });
  });
}
