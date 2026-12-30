import * as THREE from "three";

// Seeded random so every player sees the same map
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function noiseTexture(base, dots, repeat) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = dots[i % dots.length]; g.globalAlpha = .15 + rnd() * .4;
    g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const mat = (opts) => new THREE.MeshStandardMaterial({ roughness: .9, ...opts });

export function buildWorld(scene, renderer, sun) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.color.set(0xffe2b8); sun.intensity = 3; sun.position.set(-30, 40, 20);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0005;

  // Gradient sky
  const sky = document.createElement("canvas"); sky.width = 2; sky.height = 256;
  const g = sky.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#3f76b5"); grad.addColorStop(.6, "#a9cbe0"); grad.addColorStop(1, "#e8d9c0");
  g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(sky);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.Fog(0xc3d2d6, 40, 115);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220),
    mat({ map: noiseTexture("#55703a", ["#6f8c43", "#3d5229", "#8a7a4c", "#7d9a50"], 26), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  function add(geo, material, x, y, z) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  }
  const wall = mat({ map: noiseTexture("#9a948a", ["#7d776d", "#b7b1a6", "#6b655c"], 1) });
  const roof = mat({ color: 0x6e3b2c }), bark = mat({ color: 0x4f3a29 }), wood = mat({ color: 0x2f241b });
  const glass = mat({ color: 0x1d2c38, roughness: .15, metalness: .6 });
  const leaves = [0x2f5a2b, 0x3f6b2f, 0x274a2a].map(color => mat({ color, flatShading: true }));
  const rock = mat({ color: 0x77766f, flatShading: true });

  for (let i = 0; i < 46; i++) {
    const a = i * 2.399, r = 24 + (i % 5) * 5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i % 5 === 0) { // house
      add(new THREE.BoxGeometry(4, 2.8, 3.4), wall, x, 1.4, z);
      const top = add(new THREE.ConeGeometry(3.3, 1.6, 4), roof, x, 3.6, z);
      top.rotation.y = Math.PI / 4; top.scale.z = .85;
      add(new THREE.BoxGeometry(.8, 1.6, .1), wood, x, .8, z + 1.72);
      [-1.25, 1.25].forEach(dx => add(new THREE.BoxGeometry(.75, .7, .1), glass, x + dx, 1.6, z + 1.72));
    } else { // tree with several leaf clumps
      const h = 2.2 + rnd() * 1.6;
      add(new THREE.CylinderGeometry(.18, .34, h, 9), bark, x, h / 2, z);
      for (let j = 0; j < 4; j++)
        add(new THREE.IcosahedronGeometry(.8 + rnd() * .6, 1), leaves[(i + j) % 3],
          x + (rnd() - .5) * 1.5, h + rnd() * 1.2, z + (rnd() - .5) * 1.5);
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, r = 8 + rnd() * 40, s = .2 + rnd() * .6;
    const m = add(new THREE.DodecahedronGeometry(s), rock, Math.cos(a) * r, s * .4, Math.sin(a) * r);
    m.rotation.set(rnd() * 3, rnd() * 3, 0); m.scale.y = .65;
  }
  // Grass tufts
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.07, .45, 3), mat({ color: 0x719447 }), 2500);
  const d = new THREE.Object3D();
  for (let i = 0; i < 2500; i++) {
    d.position.set((rnd() - .5) * 92, .18, (rnd() - .5) * 92);
    d.scale.setScalar(.5 + rnd()); d.rotation.y = rnd() * 6; d.updateMatrix(); grass.setMatrixAt(i, d.matrix);
  }
  grass.receiveShadow = true; scene.add(grass);
}
