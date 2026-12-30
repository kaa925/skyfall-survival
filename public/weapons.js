import * as THREE from "three";
import { menu, track } from "./menu.js";
import { cam } from "./camera.js";

export function setupWeapons({ scene, camera, canvas, player, canShoot }) {
  const WEAPONS = {
    awm: { label: "AWM", mag: 5, reload: 2500, cooldown: 1200, pellets: 1, spread: 0, speed: 1.1, range: 60, damage: 100, size: .32, color: 0x2aa8ff },
    sg:  { label: "SG",  mag: 8, reload: 1800, cooldown: 700,  pellets: 8, spread: .5, speed: .8,  range: 16, damage: 20,  size: .12, color: 0xffb03a }
  };
  let current = "awm", nextShot = 0, hits = 0;
  const ammo = { awm: WEAPONS.awm.mag, sg: WEAPONS.sg.mag };
  let reloadStart = 0; // 0 = not reloading
  const bullets = [], sparks = [];
  const sphere = new THREE.SphereGeometry(1, 12, 10);
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

  // Gun model held by the player
  const gun = new THREE.Group(), gunMat = new THREE.MeshStandardMaterial({ color: 0x202a33 });
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, 1), gunMat);
  const scope = new THREE.Mesh(new THREE.BoxGeometry(.09, .1, .35), gunMat);
  scope.position.y = .14;
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(.1, .28, .16), new THREE.MeshStandardMaterial({ color: 0x4debd8 }));
  magazine.position.set(0, -.18, -.1);
  gun.add(barrel, scope, magazine);
  gun.position.set(.5, 1.25, .45);
  function styleGun() {
    barrel.scale.set(current === "sg" ? 1.6 : 1, 1, current === "sg" ? .75 : 1.35);
    scope.visible = current === "awm";
  }

  // Practice targets (local to each player)
  const targets = [[0,-10],[-8,-14],[8,-14],[-14,-3],[14,-3],[0,-20]].map(([x, z]) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.4), gunMat);
    pole.position.y = .7; g.add(pole);
    const face = new THREE.Group(); face.position.y = 1.6;
    [[.75, 0xe8433f], [.5, 0xffffff], [.25, 0xe8433f]].forEach(([r, color], i) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .1 + i * .02, 24), new THREE.MeshStandardMaterial({ color }));
      disc.rotation.x = Math.PI / 2; face.add(disc);
    });
    g.add(face); g.position.set(x, 0, z); scene.add(g);
    return { group: g, face, hp: 100, downUntil: 0 };
  });

  const hud = document.querySelector("#weapon");
  const buttons = document.querySelectorAll("[data-weapon]");
  const bar = document.querySelector("#reloadbar"), fill = bar.firstElementChild;
  function showAmmo() {
    hud.textContent = `${WEAPONS[current].label} ${reloadStart ? "ISI ULANG..." : ammo[current] + "/" + WEAPONS[current].mag} · TARGET ${hits}`;
  }
  function stopReload() { reloadStart = 0; bar.hidden = true; showAmmo(); }
  function reload() {
    if (!canShoot() || menu.paused || reloadStart || ammo[current] === WEAPONS[current].mag) return;
    reloadStart = performance.now(); bar.hidden = false; fill.style.width = "0";
    click(500);
    showAmmo();
  }
  function click(freq) {
    if (menu.muted) return;
    audio ||= new AudioContext(); audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.type = "square"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(.12, t); gain.gain.exponentialRampToValueAtTime(.001, t + .07);
    osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + .08);
  }
  function select(name) {
    if (name !== current) { reloadStart = 0; document.querySelector("#reloadbar").hidden = true; }
    current = name; styleGun();
    buttons.forEach(b => b.classList.toggle("selected", b.dataset.weapon === name));
    showAmmo();
  }

  function burst(pos, color, size) {
    const mesh = new THREE.Mesh(sphere, glow(color, .8));
    mesh.position.copy(pos); scene.add(mesh);
    sparks.push({ mesh, size, life: 1 });
  }

  let audio, kick = 0;
  const flash = new THREE.PointLight(0xffc070, 0, 8);
  flash.position.set(0, 0, .9); gun.add(flash);
  function bang() {
    if (menu.muted) return;
    audio ||= new AudioContext(); audio.resume();
    const len = current === "awm" ? .6 : .3, buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 4);
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    src.buffer = buf; filter.type = "lowpass"; filter.frequency.value = current === "awm" ? 2200 : 1200;
    gain.gain.value = .5;
    src.connect(filter).connect(gain).connect(audio.destination); src.start();
  }

  function shoot(aim) {
    const now = performance.now();
    if (!canShoot() || menu.paused || now < nextShot || reloadStart) return;
    if (!ammo[current]) { reload(); return; }
    const w = WEAPONS[current];
    nextShot = now + w.cooldown;
    ammo[current]--; showAmmo();
    bang(); kick = current === "awm" ? .35 : .22; flash.intensity = 30;
    if (aim) player.rotation.y = Math.atan2(aim.x - player.position.x, aim.z - player.position.z);
    else {
      // Light aim assist for the touch button
      let best = .35;
      const yaw = cam.yaw + Math.PI; // shoot where the camera looks
      let chosen = yaw;
      for (const t of targets) {
        if (t.downUntil) continue;
        const dx = t.group.position.x - player.position.x, dz = t.group.position.z - player.position.z;
        const a = Math.atan2(dx, dz), diff = Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)));
        if (diff < best && Math.hypot(dx, dz) < w.range) { best = diff; chosen = a; }
      }
      player.rotation.y = chosen;
    }
    for (let i = 0; i < w.pellets; i++) {
      const a = player.rotation.y + (w.pellets > 1 ? (i / (w.pellets - 1) - .5) * w.spread : 0);
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const mesh = new THREE.Mesh(sphere, glow(w.color, 1));
      mesh.scale.setScalar(w.size);
      if (current === "awm") {
        const halo = new THREE.Mesh(sphere, glow(w.color, .35));
        halo.scale.setScalar(2.2); mesh.add(halo);
      }
      mesh.position.set(player.position.x, 1.35 + player.position.y, player.position.z).addScaledVector(dir, 1);
      scene.add(mesh);
      bullets.push({ mesh, dir, w, travelled: 0, trail: current === "awm" });
    }
  }

  function update(dt) {
    const now = performance.now();
    player.add(gun); // re-attach after a character change
    kick *= Math.pow(.82, dt); flash.intensity *= Math.pow(.6, dt);
    gun.position.z = .45 - kick; gun.rotation.x = -kick * .6;
    gun.rotation.z = 0; gun.position.y = 1.25; magazine.position.y = -.18; magazine.visible = true;
    if (!canShoot()) { if (reloadStart) stopReload(); }
    else if (reloadStart) {
      const k = Math.min((now - reloadStart) / WEAPONS[current].reload, 1);
      const tilt = Math.min(1, k * 5, (1 - k) * 5); // ease in and out
      gun.rotation.z = tilt * .9; gun.rotation.x = tilt * .5; gun.position.y = 1.25 - tilt * .2;
      // magazine drops out, then a new one is pushed in
      if (k > .2 && k < .45) magazine.position.y = -.18 - (k - .2) * 3;
      else if (k >= .45 && k < .55) magazine.visible = false;
      else if (k >= .55 && k < .8) magazine.position.y = -.18 - (.8 - k) * 3;
      // left arm reaches to the gun (limb 1 is on the gun side)
      const arm = player.userData.limbs[1];
      arm.rotation.x = -1.2 * tilt + Math.sin(k * 25) * .25 * tilt;
      fill.style.width = k * 100 + "%";
      if (k === 1) { ammo[current] = WEAPONS[current].mag; click(900); stopReload(); track("reload"); }
    }
    // respawn refills both weapons
    if (!canShoot()) { ammo.awm = WEAPONS.awm.mag; ammo.sg = WEAPONS.sg.mag; showAmmo(); }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      let done = false;
      // Small sub-steps so fast shots do not pass through targets
      for (let s = 0; s < 4 && !done; s++) {
        const step = b.w.speed * dt / 4, p = b.mesh.position;
        p.addScaledVector(b.dir, step); b.travelled += step;
        for (const t of targets) {
          if (t.downUntil || Math.hypot(p.x - t.group.position.x, p.z - t.group.position.z) > .8 || p.y > 2.6) continue;
          t.hp -= b.w.damage; done = true;
          burst(p, b.w.color, current === "awm" ? 1.4 : .6);
          if (t.hp <= 0) { t.downUntil = now + 3000; hits++; select(current); track("target"); if (b.w === WEAPONS.sg) track("sg"); }
          break;
        }
      }
      if (b.trail && !done) burst(b.mesh.position, b.w.color, .25);
      if (done || b.travelled > b.w.range) { scene.remove(b.mesh); bullets.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= .07 * dt;
      if (s.life <= 0) { scene.remove(s.mesh); s.mesh.material.dispose(); sparks.splice(i, 1); continue; }
      s.mesh.scale.setScalar(s.size * (1.2 - s.life * .5));
      s.mesh.material.opacity = s.life * .7;
    }
    for (const t of targets) {
      if (t.downUntil && now > t.downUntil) { t.downUntil = 0; t.hp = 100; }
      t.face.rotation.x += ((t.downUntil ? -1.5 : 0) - t.face.rotation.x) * .2;
    }
  }

  // Controls: 1/2 pick weapon, left click or F fires
  addEventListener("keydown", e => {
    if (e.key === "1") select("awm");
    if (e.key === "2") select("sg");
    if (e.key.toLowerCase() === "f") shoot();
    if (e.key.toLowerCase() === "r") reload();
  });
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.35);
  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera);
    const point = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (point) shoot(point);
  });
  document.querySelector("#fire").addEventListener("pointerdown", e => { e.preventDefault(); shoot(); });
  document.querySelector("#reload").addEventListener("click", e => { reload(); e.currentTarget.blur(); });
  buttons.forEach(b => b.addEventListener("click", () => { select(b.dataset.weapon); b.blur(); }));
  select("awm");
  return { update };
}
