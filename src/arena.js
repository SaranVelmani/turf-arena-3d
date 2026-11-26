import * as THREE from 'three';

/* Turf area: x -13..13 (length), z -8..8 (width). 1 unit ≈ 1.6 m. */
export const TX = 13, TZ = 8, CAGE_H = 6.5;
export const GOAL_X = 11.4, STUMP_X = 8;

function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/* ---------- turf textures ---------- */
function turfTextures(low) {
  const w = low ? 1024 : 2048, h = Math.round(w / (2 * TX) * (2 * TZ));
  const s = w / (2 * TX);
  const px = (x) => (x + TX) * s, pz = (z) => (z + TZ) * s;

  const grass = canvasTex(w, h, (g) => {
    const stripes = 13;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? '#2b7d36' : '#31903e';
      g.fillRect((i * w) / stripes, 0, w / stripes + 1, h);
    }
    for (let i = 0; i < (low ? 9000 : 30000); i++) {
      const l = Math.random();
      g.fillStyle = l > 0.5 ? `rgba(170,230,140,${0.05 + Math.random() * 0.08})` : `rgba(0,30,0,${0.06 + Math.random() * 0.1})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
    // worn patches around creases / penalty spots
    for (const [x, z, r] of [[-STUMP_X + 1.2, 0, 1.6], [STUMP_X - 1.2, 0, 1.6], [0, 0, 1.4]]) {
      const gr = g.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r * s);
      gr.addColorStop(0, 'rgba(120,150,70,.25)'); gr.addColorStop(1, 'rgba(120,150,70,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });

  const lw = 0.09 * s;
  const football = canvasTex(w, h, (g) => {
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.fillStyle = 'rgba(255,255,255,.92)'; g.lineWidth = lw;
    const gx = GOAL_X, gz = 7;
    g.strokeRect(px(-gx), pz(-gz), px(gx) - px(-gx), pz(gz) - pz(-gz));
    g.beginPath(); g.moveTo(px(0), pz(-gz)); g.lineTo(px(0), pz(gz)); g.stroke();
    g.beginPath(); g.arc(px(0), pz(0), 2.2 * s, 0, Math.PI * 2); g.stroke();
    for (const side of [-1, 1]) {
      g.beginPath(); g.arc(px(side * gx), pz(0), 3.6 * s, side > 0 ? Math.PI / 2 : -Math.PI / 2, side > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke();
      g.beginPath(); g.arc(px(side * 6.3), pz(0), 0.12 * s, 0, Math.PI * 2); g.fill();
      for (const zs of [-1, 1]) {
        g.beginPath(); g.arc(px(side * gx), pz(zs * gz), 0.5 * s, 0, Math.PI * 2); g.stroke();
      }
    }
    g.beginPath(); g.arc(px(0), pz(0), 0.12 * s, 0, Math.PI * 2); g.fill();
  });

  const cricket = canvasTex(w, h, (g) => {
    // synthetic strip
    g.fillStyle = '#c9b27f';
    g.fillRect(px(-9.4), pz(-1.3), px(9.4) - px(-9.4), pz(1.3) - pz(-1.3));
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(80,60,20,${Math.random() * 0.12})`;
      g.fillRect(px(-9.4) + Math.random() * (18.8 * s), pz(-1.3) + Math.random() * 2.6 * s, 2, 2);
    }
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = lw * 0.9;
    const line = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(px(x1), pz(z1)); g.lineTo(px(x2), pz(z2)); g.stroke(); };
    for (const sd of [-1, 1]) {
      const b = sd * STUMP_X, p = sd * (STUMP_X - 1.22);
      line(b, -1.3, b, 1.3); // bowling crease
      line(p, -1.9, p, 1.9); // popping crease
      for (const zs of [-1, 1]) line(sd * (STUMP_X + 0.7), zs * 1.32, p, zs * 1.32); // return creases
      for (const zs of [-1, 1]) line(p, zs * 0.9, p - sd * 0.5, zs * 0.9); // wide guides
    }
    // boundary rope dashes
    g.setLineDash([0.5 * s, 0.4 * s]); g.strokeStyle = 'rgba(255,255,255,.55)';
    g.strokeRect(px(-12.4), pz(-7.4), 24.8 * s, 14.8 * s);
  });

  const zone = canvasTex(256, 256, (g, w2, h2) => {
    g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 10;
    for (let i = -h2; i < w2 + h2; i += 40) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - h2, h2); g.stroke(); }
  }, { repeat: [10, 6] });

  return { grass, football, cricket, zone };
}

function netTexture(rx, ry) {
  return canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 64, 3); g.fillRect(0, 0, 3, 64);
  }, { repeat: [rx, ry] });
}

function netMaterial(w, h, cell, color = 0xb7c2cf, opacity = 0.5) {
  return new THREE.MeshBasicMaterial({
    map: netTexture(w / cell, h / cell), color, transparent: true, opacity,
    side: THREE.DoubleSide, depthWrite: false,
  });
}

/* ---------- floodlight beam (fake volumetric) ---------- */
function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOp: { value: 0 }, uColor: { value: new THREE.Color(0xdfeaff) } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      uniform float uOp; uniform vec3 uColor;
      void main(){
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float a = uOp * pow(vUv.y, 1.8) * edge;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
}

/* ---------- props ---------- */
function makeFootball(r = 0.17) {
  const geo = new THREE.IcosahedronGeometry(r, 3).toNonIndexed();
  const dirsGeo = new THREE.IcosahedronGeometry(1, 0);
  const dirs = [];
  const dp = dirsGeo.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(dp, i).normalize();
    if (!dirs.some((d) => d.distanceTo(v) < 1e-3)) dirs.push(v);
  }
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const nrm = new Float32Array(pos.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const ctr = a.add(b).add(c).normalize();
    const dark = dirs.some((d) => d.dot(ctr) > 0.935);
    for (let k = 0; k < 3; k++) {
      const v = c.fromBufferAttribute(pos, i + k).normalize();
      nrm.set([v.x, v.y, v.z], (i + k) * 3);
      const shade = dark ? 0.05 : 0.92;
      col.set([shade, shade, dark ? 0.05 : 0.9], (i + k) * 3);
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
  m.castShadow = true;
  return m;
}

function makeCricketBall() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), new THREE.MeshStandardMaterial({ color: 0xb0121b, roughness: 0.35 }));
  ball.castShadow = true;
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.0905, 0.006, 6, 40), new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.6 }));
  g.add(ball, seam);
  return g;
}

function makeStumps(woodMat) {
  const g = new THREE.Group();
  const stumps = [];
  for (const z of [-0.075, 0, 0.075]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.71, 10), woodMat);
    s.geometry.translate(0, 0.355, 0);
    s.position.z = z; s.castShadow = true;
    g.add(s); stumps.push(s);
  }
  const bails = [];
  for (const z of [-0.0375, 0.0375]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.11, 8), woodMat);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.722, z); b.castShadow = true;
    b.userData.base = b.position.clone();
    g.add(b); bails.push(b);
  }
  return { group: g, stumps, bails };
}

function makeBat() {
  const pivot = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xb8945a, roughness: 0.6 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.8 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.3, 10), grip);
  handle.position.y = -0.15;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.045), wood);
  blade.position.y = -0.58;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.03), wood);
  spine.position.set(0, -0.58, -0.03);
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc6ff3d).multiplyScalar(1.4) }));
  sticker.position.set(0, -0.48, 0.0235);
  [handle, blade, spine].forEach((m) => { m.castShadow = true; });
  pivot.add(handle, blade, spine, sticker);
  return pivot;
}

function makeGoal(white) {
  const g = new THREE.Group();
  const W2 = 1.8, H = 2.0, DEP = 1.0;
  const post = new THREE.CylinderGeometry(0.05, 0.05, H, 12);
  for (const z of [-W2, W2]) {
    const p = new THREE.Mesh(post, white); p.position.set(0, H / 2, z); p.castShadow = true; g.add(p);
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, H, 8), white); bp.position.set(DEP, H / 2, z); g.add(bp);
    const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, DEP, 8), white);
    gb.rotation.z = Math.PI / 2; gb.position.set(DEP / 2, 0.03, z); g.add(gb);
    const tb = gb.clone(); tb.position.y = H; g.add(tb);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W2 * 2 + 0.1, 12), white);
  bar.rotation.x = Math.PI / 2; bar.position.y = H; bar.castShadow = true; g.add(bar);
  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, W2 * 2, 8), white);
  backBar.rotation.x = Math.PI / 2; backBar.position.set(DEP, 0.03, 0); g.add(backBar);

  const nm = netMaterial(1, 1, 1, 0xffffff, 0.75);
  nm.map.repeat.set(W2 * 2 / 0.12, H / 0.12);
  // back net: deformable
  const back = new THREE.PlaneGeometry(W2 * 2, H, 28, 14);
  back.rotateY(Math.PI / 2);
  back.translate(DEP, H / 2, 0);
  const backMesh = new THREE.Mesh(back, nm);
  backMesh.userData.base = Float32Array.from(back.attributes.position.array);
  g.add(backMesh);
  const topM = nm.clone(); topM.map = nm.map.clone(); topM.map.repeat.set(DEP / 0.12, W2 * 2 / 0.12);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(DEP, W2 * 2), topM);
  top.rotation.x = -Math.PI / 2; top.position.set(DEP / 2, H, 0); g.add(top);
  const sideM = nm.clone(); sideM.map = nm.map.clone(); sideM.map.repeat.set(DEP / 0.12, H / 0.12);
  for (const z of [-W2, W2]) {
    const sd = new THREE.Mesh(new THREE.PlaneGeometry(DEP, H), sideM);
    sd.position.set(DEP / 2, H / 2, z); g.add(sd);
  }
  g.userData = { backMesh, netMats: [nm, topM, sideM] };
  return g;
}

function makeCar(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c1118, roughness: 0.1, metalness: 0.8 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 2.0), paint); body.position.y = 0.42;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.36, 1.05), glass); cab.position.set(0, 0.8, -0.1);
  body.castShadow = cab.castShadow = true;
  g.add(body, cab);
  const wg = new THREE.CylinderGeometry(0.19, 0.19, 0.12, 14); wg.rotateZ(Math.PI / 2);
  for (const x of [-0.42, 0.42]) for (const z of [-0.62, 0.62]) {
    const w = new THREE.Mesh(wg, tyre); w.position.set(x, 0.19, z); g.add(w);
  }
  return g;
}

function pinSprite(n) {
  const tex = canvasTex(128, 160, (g) => {
    g.fillStyle = '#c6ff3d';
    g.beginPath(); g.arc(64, 60, 52, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(34, 100); g.lineTo(94, 100); g.lineTo(64, 156); g.fill();
    g.fillStyle = '#0b0e12'; g.font = '900 64px Archivo, Arial Black, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 64);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
  sp.scale.set(1.1, 1.375, 1);
  return sp;
}

/* ---------- main builder ---------- */
export function buildArena(scene, quality) {
  const T = turfTextures(quality.low);
  const root = new THREE.Group();
  scene.add(root);

  // surrounding ground
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true;
  root.add(ground);

  // turf + marking overlays
  const turfGeo = new THREE.PlaneGeometry(TX * 2, TZ * 2);
  const turf = new THREE.Mesh(turfGeo, new THREE.MeshStandardMaterial({ map: T.grass, roughness: 0.95 }));
  turf.rotation.x = -Math.PI / 2; turf.receiveShadow = true;
  root.add(turf);
  const overlay = (map, y) => {
    const m = new THREE.Mesh(turfGeo, new THREE.MeshStandardMaterial({
      map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
    root.add(m);
    return m.material;
  };
  const cricketLines = overlay(T.cricket, 0.004);
  const footballLines = overlay(T.football, 0.008);

  const zoneMat = new THREE.MeshBasicMaterial({
    map: T.zone, color: new THREE.Color(0xc6ff3d), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_X * 2, 14), zoneMat);
  zone.rotation.x = -Math.PI / 2; zone.position.y = 0.03;
  root.add(zone);

  // kerb + LED strip
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8 });
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc6ff3d).multiplyScalar(2.2) });
  for (const [w, d, x, z] of [[TX * 2 + 0.3, 0.15, 0, TZ + 0.07], [TX * 2 + 0.3, 0.15, 0, -TZ - 0.07], [0.15, TZ * 2, TX + 0.07, 0], [0.15, TZ * 2, -TX - 0.07, 0]]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), kerbMat);
    k.position.set(x, 0.12, z); k.receiveShadow = true; root.add(k);
    const l = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w > 1 ? w : 0.04, 0.04), 0.03, d > 1 ? d : 0.04), ledMat);
    l.position.set(x, 0.26, z); root.add(l);
  }

  // cage: poles, rails, nets
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 0.45, metalness: 0.7 });
  const polePts = [];
  for (let x = -TX; x <= TX + 0.01; x += TX / 4) { polePts.push([x, -TZ], [x, TZ]); }
  for (let z = -TZ + 4; z <= TZ - 4 + 0.01; z += 4) { polePts.push([-TX, z], [TX, z]); }
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, CAGE_H, 8), metal, polePts.length);
  const mtx = new THREE.Matrix4();
  polePts.forEach(([x, z], i) => { mtx.makeTranslation(x, CAGE_H / 2, z); poles.setMatrixAt(i, mtx); });
  poles.castShadow = true;
  root.add(poles);
  for (const [len, x, z, rot] of [[TX * 2, 0, TZ, 0], [TX * 2, 0, -TZ, 0], [TZ * 2, TX, 0, 1], [TZ * 2, -TX, 0, 1]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), metal);
    r.position.set(x, CAGE_H, z); if (rot) r.rotation.y = Math.PI / 2; root.add(r);
  }
  const netMats = [];
  const longNet = netMaterial(TX * 2, CAGE_H, 0.22); netMats.push(longNet);
  const shortNet = netMaterial(TZ * 2, CAGE_H, 0.22); netMats.push(shortNet);
  const roofNet = netMaterial(TX * 2, TZ * 2, 0.34, 0xb7c2cf, 0.32); netMats.push(roofNet);
  for (const z of [-TZ, TZ]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(TX * 2, CAGE_H), longNet);
    n.position.set(0, CAGE_H / 2, z); n.renderOrder = 2; root.add(n);
  }
  for (const x of [-TX, TX]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(TZ * 2, CAGE_H), shortNet);
    n.position.set(x, CAGE_H / 2, 0); n.rotation.y = Math.PI / 2; n.renderOrder = 2; root.add(n);
  }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(TX * 2, TZ * 2), roofNet);
  roof.rotation.x = -Math.PI / 2; roof.position.y = CAGE_H; roof.renderOrder = 3; root.add(roof);

  // floodlight towers
  const lampTex = canvasTex(320, 160, (g, w, h) => {
    g.fillStyle = '#20242b'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const x = 30 + c * 52, y = 30 + r * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, 22);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#e9f1ff'); gr.addColorStop(1, '#3a4250');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 21, 0, Math.PI * 2); g.fill();
    }
  });
  const towers = [];
  const TOWER_H = 13;
  for (const [x, z] of [[-15.5, -10.5], [15.5, -10.5], [-15.5, 10.5], [15.5, 10.5]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, TOWER_H, 10), metal);
    pole.position.set(x, TOWER_H / 2, z); pole.castShadow = true; root.add(pole);
    const head = new THREE.Group();
    head.position.set(x, TOWER_H, z);
    head.lookAt(x * 0.15, 0, z * 0.15);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.75, 0.3), metal);
    const lampMat = new THREE.MeshBasicMaterial({ map: lampTex, color: 0x222222 });
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.55), lampMat);
    lamp.position.z = 0.16;
    head.add(frame, lamp);
    root.add(head);
    const L = head.position.distanceTo(new THREE.Vector3(x * 0.15, 0, z * 0.15));
    const coneGeo = new THREE.CylinderGeometry(1.2, 7.5, L, 32, 1, true);
    coneGeo.translate(0, -L / 2, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(coneGeo, beamMaterial());
    beam.position.z = 0.2;
    head.add(beam);
    const spot = new THREE.SpotLight(0xf1f5ff, 0, 0, 0.62, 0.6, 0);
    spot.position.copy(head.position);
    spot.target.position.set(x * 0.2, 0, z * 0.2);
    root.add(spot, spot.target);
    towers.push({ lampMat, beamMat: beam.material, spot, level: 0 });
  }

  // stars
  const starCount = quality.low ? 350 : 800;
  const sp = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(0.15 + Math.random() * 0.85);
    sp.set([Math.sin(ph) * Math.cos(th) * 110, Math.cos(ph) * 110, Math.sin(ph) * Math.sin(th) * 110], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.45, color: 0xcfd8ff, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
  root.add(stars);

  // skyline
  const winTex = canvasTex(64, 128, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 128; y += 9) for (let x = 4; x < 64; x += 9) {
      if (Math.random() < 0.2) { g.fillStyle = Math.random() < 0.7 ? '#ffd59a' : '#bfe0ff'; g.fillRect(x, y, 5, 5); }
    }
  });
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x0d1119, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.45, roughness: 1 });
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
  const SKY = 64;
  const skyline = new THREE.InstancedMesh(bGeo, skyMat, SKY);
  const q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  for (let i = 0; i < SKY; i++) {
    const a = (i / SKY) * Math.PI * 2 + Math.random() * 0.05, r = 78 + Math.random() * 26;
    ps.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
    sc.set(6 + Math.random() * 8, 6 + Math.random() * 26, 6 + Math.random() * 8);
    skyline.setMatrixAt(i, mtx.compose(ps, q, sc));
  }
  root.add(skyline);

  // facilities (behind the far net, z ≈ -14)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6dade, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.7 });
  const warmGlass = new THREE.MeshStandardMaterial({ color: 0x1e1810, emissive: 0xffb35c, emissiveIntensity: 1.3, roughness: 0.2 });
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc6ff3d).multiplyScalar(1.8) });
  const fac = new THREE.Group(); root.add(fac);
  // 1 changing rooms
  {
    const g = new THREE.Group(); g.position.set(-8, 0, -14.2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(6, 2.8, 3), wallMat); box.position.y = 1.4;
    const roofS = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.18, 3.6), darkMat); roofS.position.set(0, 2.9, 0.2);
    box.castShadow = box.receiveShadow = roofS.castShadow = true;
    g.add(box, roofS);
    for (const x of [-2, 0, 2]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.0), darkMat); d.position.set(x, 1.0, 1.51); g.add(d);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.04), stripMat); s.position.set(x, 2.15, 1.53); g.add(s);
    }
    fac.add(g);
  }
  // 2 café
  {
    const g = new THREE.Group(); g.position.set(0.5, 0, -14.6);
    const box = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 3.2), wallMat); box.position.y = 1.3;
    box.castShadow = box.receiveShadow = true;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), warmGlass); win.position.set(0, 1.25, 1.61);
    const awnTex = canvasTex(256, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#c6ff3d' : '#14171c'; c.fillRect(i * 16, 0, 16, 32); } });
    const awn = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 1.3), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.7 }));
    awn.position.set(0, 2.35, 2.15); awn.rotation.x = 0.3; awn.castShadow = true;
    g.add(box, win, awn);
    const umb = new THREE.MeshStandardMaterial({ color: 0xc6ff3d, roughness: 0.6 });
    for (const x of [-1.6, 0.2, 2.0]) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), wallMat); top.position.set(x, 0.72, 3.9);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), darkMat); leg.position.set(x, 0.95, 3.9);
      const u = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.4, 16, 1, true), umb); u.position.set(x, 1.95, 3.9);
      top.castShadow = u.castShadow = true;
      g.add(top, leg, u);
    }
    fac.add(g);
  }
  // 3 parking
  {
    const g = new THREE.Group(); g.position.set(10.5, 0, -15);
    const lot = canvasTex(512, 256, (c) => {
      c.fillStyle = '#2b2e33'; c.fillRect(0, 0, 512, 256);
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4;
      for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(20 + i * 94, 20); c.lineTo(20 + i * 94, 150); c.stroke(); }
    });
    const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.5), new THREE.MeshStandardMaterial({ map: lot, roughness: 0.95 }));
    asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 0.005; asphalt.receiveShadow = true;
    g.add(asphalt);
    [0xc1121f, 0xe9e6df, 0x1d3557, 0x2a9d8f].forEach((c, i) => {
      if (i === 2 && quality.low) return;
      const car = makeCar(c); car.position.set(-4.55 + 0.97 + i * 2.02 + (i > 1 ? 2.02 : 0), 0, -0.9);
      g.add(car);
    });
    fac.add(g);
  }
  const pins = [pinSprite(1), pinSprite(2), pinSprite(3)];
  pins[0].position.set(-8, 4.6, -13); pins[1].position.set(0.5, 4.4, -13.2); pins[2].position.set(10.5, 3.4, -14.5);
  pins.forEach((p) => { p.userData.y = p.position.y; root.add(p); });

  // cricket
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9c9a6, roughness: 0.55 });
  const cricket = new THREE.Group(); root.add(cricket);
  const strikerStumps = makeStumps(woodMat); strikerStumps.group.position.x = -STUMP_X;
  const bowlerStumps = makeStumps(woodMat); bowlerStumps.group.position.x = STUMP_X;
  cricket.add(strikerStumps.group, bowlerStumps.group);
  const bat = makeBat(); bat.position.set(-7.35, 1.05, 0.42);
  cricket.add(bat);
  const cBall = makeCricketBall(); root.add(cBall);

  // football
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const goalR = makeGoal(white); goalR.position.x = GOAL_X;
  const goalL = makeGoal(white); goalL.position.x = -GOAL_X; goalL.rotation.y = Math.PI;
  const goals = new THREE.Group(); goals.add(goalR, goalL); root.add(goals);
  const fBall = makeFootball(); root.add(fBall);

  /* ---------- theme ---------- */
  const goalNetMats = [...goalR.userData.netMats, ...goalL.userData.netMats];
  function setTheme(mode) {
    const day = mode === 'light';
    groundMat.color.setHex(day ? 0x8f948f : 0x15181d);
    kerbMat.color.setHex(day ? 0x9aa0a6 : 0x3a3f46);
    netMats.forEach((m, i) => { m.color.setHex(day ? 0x2b3138 : 0xb7c2cf); m.opacity = day ? (i === 2 ? 0.25 : 0.42) : (i === 2 ? 0.32 : 0.5); });
    goalNetMats.forEach((m) => { m.color.setHex(day ? 0xffffff : 0xffffff); m.opacity = day ? 0.9 : 0.75; });
    stars.visible = !day;
    skyMat.color.setHex(day ? 0x9fb1bf : 0x0d1119);
    skyMat.emissiveIntensity = day ? 0 : 0.45;
    warmGlass.emissiveIntensity = day ? 0.25 : 1.3;
    ledMat.color.set(0xc6ff3d).multiplyScalar(day ? 0.9 : 2.2);
    stripMat.color.set(0xc6ff3d).multiplyScalar(day ? 0.9 : 1.8);
    zoneMat.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    zoneMat.color.setHex(day ? 0x7fd400 : 0xc6ff3d);
    zoneMat.needsUpdate = true;
  }

  return {
    root, cricketLines, footballLines, zoneMat, towers, stars,
    strikerStumps, bowlerStumps, cricket, bat, cBall, goals, goalR, fBall, pins, setTheme,
  };
}
