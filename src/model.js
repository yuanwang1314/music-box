import * as THREE from 'three';
import { MIDI_MIN, TOOTH_COUNT } from './tunes.js';

/**
 * TEARDOWN LAB · 机械八音盒 — procedural 3D model.
 * Contract: music-box/CONTRACT.md section 3.
 * Geometry is authored in world coordinates; part groups sit at the origin so
 * setExplode() simply offsets each group. Rotors are sub-groups positioned on
 * their shafts and rotated around local X.
 */

const TAU = Math.PI * 2;
const CYL_AXIS_Y = 1.55;
const CYL_AXIS_Z = -0.45;
const CYL_RADIUS = 0.55;
const COMB_BASE_Y = 1.35;
const COMB_BASE_Z = 1.42;
const TINE_TIP_RADIUS = 0.72;
const TINE_TIP_PHI_START = (48 * Math.PI) / 180;
const TINE_TIP_PHI_END = (88 * Math.PI) / 180;
const TOOTH_PITCH = 0.095;
const TOOTH_X0 = -1.65;
const toothX = (i) => TOOTH_X0 + i * TOOTH_PITCH;

const EXPLODE_OFFSETS = {
  dome: [0, 2.3, 0],
  plinth: [0, -1.5, 0],
  bedplate: [0, -0.55, 0],
  cylinder: [0, 1.4, -1.0],
  comb: [0, 0.35, 1.7],
  barrel: [-0.8, 0.9, -1.5],
  gears: [1.5, 0.3, 0],
  governor: [1.3, 0.9, 0.5],
  windingKey: [2.1, 0.2, 0.2],
  startLever: [0.4, 0.6, 1.0],
};

export function createMusicBox() {
  const group = new THREE.Group();
  group.name = 'music-box';

  /* ------------------------------ materials ------------------------------ */
  const woodTex = makeWoodTexture();
  const matWood = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.58,
    envMapIntensity: 0.55,
  });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x1f140e, metalness: 0.05, roughness: 0.72 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xc7a05a, metalness: 0.96, roughness: 0.27, envMapIntensity: 1.05 });
  const matBrassDark = new THREE.MeshStandardMaterial({ color: 0x8a6a36, metalness: 0.9, roughness: 0.42, envMapIntensity: 0.9 });
  const matBrassSatin = new THREE.MeshStandardMaterial({ color: 0xb08c4a, metalness: 0.88, roughness: 0.38, envMapIntensity: 0.9 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x9aa5b2, metalness: 1, roughness: 0.22, envMapIntensity: 1.1 });
  const matBlueSteel = new THREE.MeshStandardMaterial({ color: 0x3d5c7c, metalness: 1, roughness: 0.26, envMapIntensity: 1.1 });
  const matSpring = new THREE.MeshStandardMaterial({ color: 0x34506d, metalness: 1, roughness: 0.3, envMapIntensity: 1.0 });
  const matPin = new THREE.MeshStandardMaterial({ color: 0xc9b07a, metalness: 1, roughness: 0.2, envMapIntensity: 1.1 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xcfe0ff,
    transparent: true,
    opacity: 0.075,
    roughness: 0.04,
    metalness: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.15,
  });
  const matBarrelShell = matBrass.clone(); // cloned so cutaway can fade it alone
  const matCylinderShell = matBrass.clone();
  const matNameplate = new THREE.MeshStandardMaterial({
    map: makeNameplateTexture(),
    color: 0xffffff,
    metalness: 0.86,
    roughness: 0.34,
    envMapIntensity: 1.0,
  });

  /* ------------------------------- helpers -------------------------------- */
  function addMesh(parent, geo, mat, x, y, z, partId, opts = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = opts.castShadow !== false;
    m.receiveShadow = opts.receiveShadow !== false;
    m.userData.partId = partId;
    if (opts.noPick) m.userData.noPick = true;
    if (opts.noShadow) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
    parent.add(m);
    return m;
  }

  function addRod(parent, a, b, radius, mat, partId, radial = 8) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, radial);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.partId = partId;
    parent.add(m);
    return m;
  }

  function makeGear({ teeth, radius, thickness = 0.085, mat, partId }) {
    const g = new THREE.Group();
    g.userData.partId = partId;
    const rootR = radius * 0.855;
    const toothH = radius - rootR;
    // body disc
    const discGeo = new THREE.CylinderGeometry(rootR * 0.96, rootR * 0.96, thickness, Math.min(64, Math.max(24, teeth)));
    discGeo.rotateZ(Math.PI / 2);
    addMesh(g, discGeo, mat, 0, 0, 0, partId);
    // rim ring
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rootR * 0.86, 0.022, 8, 48), mat);
    rim.rotation.y = Math.PI / 2;
    rim.castShadow = true;
    rim.userData.partId = partId;
    g.add(rim);
    // hub
    const hubGeo = new THREE.CylinderGeometry(rootR * 0.3, rootR * 0.3, thickness * 1.35, 20);
    hubGeo.rotateZ(Math.PI / 2);
    addMesh(g, hubGeo, matBrassDark, 0, 0, 0, partId);
    // spokes
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU + Math.PI / 4;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(thickness * 0.55, rootR * 0.52, 0.055), mat);
      spoke.position.set(0, Math.cos(a) * rootR * 0.52, Math.sin(a) * rootR * 0.52);
      spoke.rotation.x = a;
      spoke.castShadow = true;
      spoke.userData.partId = partId;
      g.add(spoke);
    }
    // teeth
    const toothW = ((TAU * radius) / teeth) * 0.52;
    const rr = rootR + toothH * 0.5;
    const toothGeo = new THREE.BoxGeometry(thickness * 0.92, toothH + 0.02, toothW);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU;
      const tm = new THREE.Mesh(toothGeo, mat);
      tm.position.set(0, Math.cos(a) * rr, Math.sin(a) * rr);
      tm.rotation.x = a;
      tm.castShadow = true;
      tm.receiveShadow = false;
      tm.userData.partId = partId;
      g.add(tm);
    }
    return g;
  }

  /* ------------------------------- 1. plinth ------------------------------ */
  const plinthGroup = new THREE.Group();
  plinthGroup.userData.partId = 'plinth';

  const plinthBody = addMesh(plinthGroup, new THREE.BoxGeometry(7.6, 1.0, 6.0), matWood, 0, -0.05, 0, 'plinth');
  plinthBody.receiveShadow = true;
  // moldings
  addMesh(plinthGroup, new THREE.BoxGeometry(7.72, 0.09, 6.12), matWoodDark, 0, 0.435, 0, 'plinth');
  addMesh(plinthGroup, new THREE.BoxGeometry(7.72, 0.12, 6.12), matWoodDark, 0, -0.5, 0, 'plinth');
  // brass inlay strips around the top edge
  addMesh(plinthGroup, new THREE.BoxGeometry(7.64, 0.018, 0.05), matBrass, 0, 0.455, 3.02, 'plinth');
  addMesh(plinthGroup, new THREE.BoxGeometry(7.64, 0.018, 0.05), matBrass, 0, 0.455, -3.02, 'plinth');
  addMesh(plinthGroup, new THREE.BoxGeometry(0.05, 0.018, 6.04), matBrass, 3.82, 0.455, 0, 'plinth');
  addMesh(plinthGroup, new THREE.BoxGeometry(0.05, 0.018, 6.04), matBrass, -3.82, 0.455, 0, 'plinth');
  // brass feet
  for (const [fx, fz] of [
    [3.3, 2.55],
    [-3.3, 2.55],
    [3.3, -2.55],
    [-3.3, -2.55],
  ]) {
    addMesh(plinthGroup, new THREE.CylinderGeometry(0.16, 0.2, 0.42, 16), matBrass, fx, -0.76, fz, 'plinth');
    addMesh(plinthGroup, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16), matBrassDark, fx, -0.955, fz, 'plinth');
  }
  // nameplate (brass plate + printed face)
  addMesh(plinthGroup, new THREE.BoxGeometry(2.5, 0.66, 0.04), matBrass, 0, 0.07, 3.0, 'plinth');
  const plateFace = addMesh(plinthGroup, new THREE.PlaneGeometry(2.38, 0.56), matNameplate, 0, 0.07, 3.025, 'plinth', { castShadow: false });
  plateFace.receiveShadow = false;
  for (const sx of [-1.14, 1.14]) {
    addMesh(plinthGroup, new THREE.SphereGeometry(0.022, 10, 10), matBrassDark, sx, 0.32, 3.03, 'plinth');
    addMesh(plinthGroup, new THREE.SphereGeometry(0.022, 10, 10), matBrassDark, sx, -0.18, 3.03, 'plinth');
  }
  group.add(plinthGroup);

  /* ------------------------------ 2. bedplate ----------------------------- */
  const bedplateGroup = new THREE.Group();
  bedplateGroup.userData.partId = 'bedplate';
  const bedplate = addMesh(bedplateGroup, new THREE.BoxGeometry(6.6, 0.12, 5.1), matBrass, 0, 0.58, 0, 'bedplate');
  bedplate.receiveShadow = true;
  addMesh(bedplateGroup, new THREE.BoxGeometry(6.44, 0.03, 4.94), matBrassSatin, 0, 0.646, 0, 'bedplate');
  // corner screws + engraved border strips
  for (const [sx, sz] of [
    [3.12, 2.36],
    [-3.12, 2.36],
    [3.12, -2.36],
    [-3.12, -2.36],
  ]) {
    addMesh(bedplateGroup, new THREE.CylinderGeometry(0.07, 0.07, 0.035, 14), matBrassDark, sx, 0.672, sz, 'bedplate');
    addMesh(bedplateGroup, new THREE.CylinderGeometry(0.03, 0.03, 0.045, 6), matSteel, sx, 0.678, sz, 'bedplate');
  }
  group.add(bedplateGroup);

  /* ------------------------------- 3. dome -------------------------------- */
  const domeGroup = new THREE.Group();
  domeGroup.userData.partId = 'dome';
  const glassPanes = [];
  const paneY = 0.64 + 2.31 / 2;
  const addPane = (geo, x, y, z, rx, ry) => {
    const m = addMesh(domeGroup, geo, matGlass, x, y, z, 'dome', { noPick: true, noShadow: true });
    m.rotation.x = rx || 0;
    m.rotation.y = ry || 0;
    m.renderOrder = 2;
    glassPanes.push(m);
    return m;
  };
  addPane(new THREE.PlaneGeometry(6.6, 2.31), 0, paneY, 2.5, 0, 0);
  addPane(new THREE.PlaneGeometry(6.6, 2.31), 0, paneY, -2.5, 0, Math.PI);
  addPane(new THREE.PlaneGeometry(5.0, 2.31), 3.3, paneY, 0, 0, Math.PI / 2);
  addPane(new THREE.PlaneGeometry(5.0, 2.31), -3.3, paneY, 0, 0, -Math.PI / 2);
  addPane(new THREE.PlaneGeometry(6.6, 5.0), 0, 2.95, 0, -Math.PI / 2, 0);
  // brass corner posts + frames
  for (const px of [-3.3, 3.3]) {
    for (const pz of [-2.5, 2.5]) {
      addMesh(domeGroup, new THREE.BoxGeometry(0.055, 2.31, 0.055), matBrass, px, paneY, pz, 'dome');
      addMesh(domeGroup, new THREE.BoxGeometry(0.085, 0.055, 0.085), matBrassDark, px, 0.665, pz, 'dome');
      addMesh(domeGroup, new THREE.BoxGeometry(0.085, 0.055, 0.085), matBrassDark, px, 2.95, pz, 'dome');
    }
  }
  for (const fz of [-2.5, 2.5]) {
    addMesh(domeGroup, new THREE.BoxGeometry(6.66, 0.05, 0.06), matBrass, 0, 2.95, fz, 'dome');
    addMesh(domeGroup, new THREE.BoxGeometry(6.66, 0.045, 0.06), matBrassDark, 0, 0.665, fz, 'dome');
  }
  for (const fx of [-3.3, 3.3]) {
    addMesh(domeGroup, new THREE.BoxGeometry(0.06, 0.05, 5.06), matBrass, fx, 2.95, 0, 'dome');
    addMesh(domeGroup, new THREE.BoxGeometry(0.06, 0.045, 5.06), matBrassDark, fx, 0.665, 0, 'dome');
  }
  // finial
  addMesh(domeGroup, new THREE.CylinderGeometry(0.05, 0.075, 0.12, 16), matBrass, 0, 3.03, 0, 'dome');
  addMesh(domeGroup, new THREE.SphereGeometry(0.085, 20, 16), matBrass, 0, 3.12, 0, 'dome');
  group.add(domeGroup);

  /* ------------------------------ 4. cylinder ----------------------------- */
  const cylinderGroup = new THREE.Group();
  cylinderGroup.userData.partId = 'cylinder';
  // bearing brackets
  for (const bx of [-2.12, 2.12]) {
    addMesh(cylinderGroup, new THREE.BoxGeometry(0.16, 1.04, 0.34), matBrass, bx, 1.12, CYL_AXIS_Z, 'cylinder');
    addMesh(cylinderGroup, new THREE.BoxGeometry(0.24, 0.07, 0.42), matBrassDark, bx, 0.69, CYL_AXIS_Z, 'cylinder');
    const bearing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 24), matBrassDark);
    bearing.position.set(bx, CYL_AXIS_Y, CYL_AXIS_Z);
    bearing.rotation.y = Math.PI / 2;
    bearing.castShadow = true;
    bearing.userData.partId = 'cylinder';
    cylinderGroup.add(bearing);
  }
  // static arbor
  addRod(cylinderGroup, new THREE.Vector3(-2.3, CYL_AXIS_Y, CYL_AXIS_Z), new THREE.Vector3(2.32, CYL_AXIS_Y, CYL_AXIS_Z), 0.06, matSteel, 'cylinder', 14);
  // rotating hub + shell + pins
  const cylinderRotor = new THREE.Group();
  cylinderRotor.position.set(0, CYL_AXIS_Y, CYL_AXIS_Z);
  cylinderGroup.add(cylinderRotor);

  const shellGeo = new THREE.CylinderGeometry(CYL_RADIUS, CYL_RADIUS, 3.6, 48, 1, false);
  shellGeo.rotateZ(Math.PI / 2);
  const cylinderShell = addMesh(cylinderRotor, shellGeo, matCylinderShell, 0, 0, 0, 'cylinder');
  cylinderShell.name = 'cylinder-shell';
  for (const cx of [-1.8, 1.8]) {
    addMesh(cylinderRotor, new THREE.CylinderGeometry(0.58, 0.58, 0.05, 36).rotateZ(Math.PI / 2), matBrass, cx, 0, 0, 'cylinder');
    addMesh(cylinderRotor, new THREE.TorusGeometry(0.56, 0.025, 8, 40).rotateY(Math.PI / 2), matBrassDark, cx * 0.94, 0, 0, 'cylinder');
  }
  // slight decorative rings on the shell
  for (const rx of [-0.45, 0.45]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(CYL_RADIUS + 0.004, 0.008, 6, 48), matBrassDark);
    ring.position.set(rx, 0, 0);
    ring.rotation.y = Math.PI / 2;
    ring.userData.partId = 'cylinder';
    cylinderRotor.add(ring);
  }
  const pinsGroup = new THREE.Group();
  pinsGroup.userData.partId = 'cylinder';
  cylinderRotor.add(pinsGroup);
  group.add(cylinderGroup);

  /* -------------------------------- 5. comb ------------------------------- */
  const combGroup = new THREE.Group();
  combGroup.userData.partId = 'comb';
  // comb bed + clamp
  addMesh(combGroup, new THREE.BoxGeometry(3.72, 0.14, 0.36), matSteel, 0, COMB_BASE_Y - 0.02, 1.47, 'comb');
  addMesh(combGroup, new THREE.BoxGeometry(3.56, 0.06, 0.2), matBrass, 0, COMB_BASE_Y + 0.09, 1.46, 'comb');
  for (const sx of [-1.58, 1.58]) {
    addMesh(combGroup, new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), matBrassDark, sx, COMB_BASE_Y + 0.14, 1.46, 'comb');
  }
  // support posts
  for (const sx of [-1.55, 1.55]) {
    addMesh(combGroup, new THREE.BoxGeometry(0.14, 0.66, 0.2), matBrass, sx, 0.96, 1.46, 'comb');
    addMesh(combGroup, new THREE.BoxGeometry(0.22, 0.06, 0.3), matBrassDark, sx, 0.67, 1.46, 'comb');
  }
  // tines
  const teeth = [];
  const tipAngles = new Array(TOOTH_COUNT);
  const toothGeo = new THREE.BoxGeometry(0.072, 0.02, 1).translate(0, 0, -0.5);
  for (let i = 0; i < TOOTH_COUNT; i++) {
    const x = toothX(i);
    const u = TOOTH_COUNT > 1 ? i / (TOOTH_COUNT - 1) : 0;
    const phi = TINE_TIP_PHI_START + (TINE_TIP_PHI_END - TINE_TIP_PHI_START) * u;
    const tip = new THREE.Vector3(x, CYL_AXIS_Y - TINE_TIP_RADIUS * Math.cos(phi), CYL_AXIS_Z + TINE_TIP_RADIUS * Math.sin(phi));
    tipAngles[i] = Math.atan2(tip.z - CYL_AXIS_Z, tip.y - CYL_AXIS_Y);
    const base = new THREE.Vector3(x, COMB_BASE_Y, COMB_BASE_Z);
    const dir = tip.clone().sub(base);
    const len = dir.length();
    const pivot = new THREE.Group();
    pivot.position.copy(base);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.normalize());
    pivot.userData.partId = 'comb';
    const tine = new THREE.Mesh(toothGeo, matBlueSteel);
    tine.scale.set(1, 1, len);
    tine.position.set(0, 0, 0);
    tine.castShadow = true;
    tine.receiveShadow = false;
    tine.userData.partId = 'comb';
    pivot.add(tine);
    combGroup.add(pivot);
    teeth.push({ pivot, mesh: tine, amp: 0, phase: 0 });
  }
  group.add(combGroup);

  /* ------------------------------- 6. barrel ------------------------------ */
  const barrelGroup = new THREE.Group();
  barrelGroup.userData.partId = 'barrel';
  const BARREL_X = -0.95;
  const BARREL_Y = 1.05;
  const BARREL_Z = -1.52;
  const barrelShellGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.98, 40, 1, false).rotateZ(Math.PI / 2);
  const barrelShell = addMesh(barrelGroup, barrelShellGeo, matBarrelShell, BARREL_X, BARREL_Y, BARREL_Z, 'barrel');
  barrelShell.name = 'barrel-shell';
  for (const cx of [BARREL_X - 0.49, BARREL_X + 0.49]) {
    addMesh(barrelGroup, new THREE.CylinderGeometry(0.63, 0.63, 0.05, 32).rotateZ(Math.PI / 2), matBarrelShell, cx, BARREL_Y, BARREL_Z, 'barrel');
    addMesh(barrelGroup, new THREE.TorusGeometry(0.61, 0.022, 8, 36).rotateY(Math.PI / 2), matBrassDark, cx, BARREL_Y, BARREL_Z, 'barrel');
  }
  // long arbor to the winding key
  addRod(barrelGroup, new THREE.Vector3(-1.55, BARREL_Y, BARREL_Z), new THREE.Vector3(3.02, BARREL_Y, BARREL_Z), 0.05, matSteel, 'barrel', 12);
  // spiral mainspring
  const springPts = [];
  for (let i = 0; i <= 260; i++) {
    const u = i / 260;
    const a = u * 3.4 * TAU;
    const r = 0.07 + u * 0.44;
    springPts.push(new THREE.Vector3(0, Math.cos(a) * r, Math.sin(a) * r));
  }
  const springCurve = new THREE.CatmullRomCurve3(springPts);
  const springGeo = new THREE.TubeGeometry(springCurve, 280, 0.018, 5, false);
  const spring = new THREE.Mesh(springGeo, matSpring);
  spring.position.set(BARREL_X, BARREL_Y, BARREL_Z);
  spring.castShadow = true;
  spring.userData.partId = 'barrel';
  barrelGroup.add(spring);
  // small arbor hub inside
  addMesh(barrelGroup, new THREE.CylinderGeometry(0.1, 0.1, 0.2, 20).rotateZ(Math.PI / 2), matBrassDark, BARREL_X, BARREL_Y, BARREL_Z, 'barrel');
  group.add(barrelGroup);

  /* -------------------------------- 7. gears ------------------------------ */
  const gearsGroup = new THREE.Group();
  gearsGroup.userData.partId = 'gears';
  const gear72 = makeGear({ teeth: 72, radius: 0.72, thickness: 0.085, mat: matBrass, partId: 'gears' });
  gear72.position.set(2.16, BARREL_Y, BARREL_Z);
  gearsGroup.add(gear72);
  const gear46 = makeGear({ teeth: 46, radius: 0.46, thickness: 0.085, mat: matBrass, partId: 'gears' });
  gear46.position.set(2.16, CYL_AXIS_Y, CYL_AXIS_Z);
  gearsGroup.add(gear46);
  // bearing pillars
  addMesh(gearsGroup, new THREE.BoxGeometry(0.2, 0.38, 0.34), matBrass, 2.16, 0.82, BARREL_Z, 'gears');
  addMesh(gearsGroup, new THREE.BoxGeometry(0.32, 0.06, 0.46), matBrassDark, 2.16, 0.7, BARREL_Z, 'gears');
  addMesh(gearsGroup, new THREE.BoxGeometry(0.2, 0.84, 0.34), matBrass, 2.16, 1.06, CYL_AXIS_Z, 'gears');
  addMesh(gearsGroup, new THREE.BoxGeometry(0.32, 0.06, 0.46), matBrassDark, 2.16, 0.7, CYL_AXIS_Z, 'gears');
  group.add(gearsGroup);

  /* ------------------------------- 8. governor ---------------------------- */
  const governorGroup = new THREE.Group();
  governorGroup.userData.partId = 'governor';
  const GOV_Y = 1.9;
  const GOV_Z = 0.1;
  const governorGear = makeGear({ teeth: 12, radius: 0.19, thickness: 0.075, mat: matBrass, partId: 'governor' });
  governorGear.position.set(2.16, GOV_Y, GOV_Z);
  governorGroup.add(governorGear);
  // fixed shaft + bearing post
  addRod(governorGroup, new THREE.Vector3(2.16, GOV_Y, GOV_Z), new THREE.Vector3(2.48, GOV_Y, GOV_Z), 0.05, matSteel, 'governor', 12);
  addMesh(governorGroup, new THREE.BoxGeometry(0.18, 1.26, 0.26), matBrass, 2.3, 1.26, GOV_Z, 'governor');
  addMesh(governorGroup, new THREE.BoxGeometry(0.3, 0.06, 0.4), matBrassDark, 2.3, 0.67, GOV_Z, 'governor');
  const govRotor = new THREE.Group();
  govRotor.position.set(0, GOV_Y, GOV_Z);
  governorGroup.add(govRotor);
  // hub (local x along shaft)
  addMesh(govRotor, new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16).rotateZ(Math.PI / 2), matBrassDark, 2.58, 0, 0, 'governor');
  addMesh(govRotor, new THREE.SphereGeometry(0.07, 16, 12), matBrassDark, 2.72, 0, 0, 'governor');
  // two flyball arms (symmetrical in local y)
  for (const sgn of [-1, 1]) {
    const ballPos = new THREE.Vector3(2.9, sgn * 0.27, 0);
    addRod(govRotor, new THREE.Vector3(2.62, 0, 0), ballPos, 0.025, matSteel, 'governor', 8);
    addMesh(govRotor, new THREE.SphereGeometry(0.1, 20, 16), matBrass, ballPos.x, ballPos.y, ballPos.z, 'governor');
  }
  group.add(governorGroup);

  /* ----------------------------- 9. winding key --------------------------- */
  const windingKeyGroup = new THREE.Group();
  windingKeyGroup.userData.partId = 'windingKey';
  const keyRotor = new THREE.Group();
  keyRotor.position.set(3.0, BARREL_Y, BARREL_Z);
  windingKeyGroup.add(keyRotor);
  // butterfly key: ring + two lobes, axis X
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 10, 28), matBrass);
  keyRing.rotation.y = Math.PI / 2;
  keyRing.castShadow = true;
  keyRing.userData.partId = 'windingKey';
  keyRotor.add(keyRing);
  for (const sgn of [-1, 1]) {
    const lobe = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 12), matBrass);
    lobe.rotation.z = 0;
    lobe.scale.set(0.5, 1, 1.15);
    lobe.position.set(0, sgn * 0.25, 0);
    lobe.castShadow = true;
    lobe.userData.partId = 'windingKey';
    keyRotor.add(lobe);
  }
  addMesh(keyRotor, new THREE.SphereGeometry(0.075, 16, 12), matBrassDark, 0, 0, 0, 'windingKey');
  // ratchet wheel + pawl
  const ratchetRotor = new THREE.Group();
  ratchetRotor.position.set(2.45, BARREL_Y, BARREL_Z);
  windingKeyGroup.add(ratchetRotor);
  const ratchet = makeGear({ teeth: 14, radius: 0.22, thickness: 0.06, mat: matBrassDark, partId: 'windingKey' });
  ratchetRotor.add(ratchet);
  addRod(windingKeyGroup, new THREE.Vector3(2.44, BARREL_Y + 0.28, BARREL_Z), new THREE.Vector3(2.58, BARREL_Y + 0.19, BARREL_Z), 0.024, matSteel, 'windingKey', 8);
  addMesh(windingKeyGroup, new THREE.SphereGeometry(0.035, 10, 10), matSteel, 2.44, BARREL_Y + 0.28, BARREL_Z, 'windingKey');
  group.add(windingKeyGroup);

  /* ----------------------------- 10. start lever -------------------------- */
  const startLeverGroup = new THREE.Group();
  startLeverGroup.userData.partId = 'startLever';
  addMesh(startLeverGroup, new THREE.BoxGeometry(0.26, 0.1, 0.26), matBrass, 1.72, 0.7, 1.56, 'startLever');
  addMesh(startLeverGroup, new THREE.CylinderGeometry(0.09, 0.1, 0.06, 16), matBrassDark, 1.72, 0.76, 1.56, 'startLever');
  const leverPivot = new THREE.Group();
  leverPivot.position.set(1.72, 0.79, 1.56);
  startLeverGroup.add(leverPivot);
  addRod(leverPivot, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.24, 0.14), 0.026, matSteel, 'startLever', 8);
  addMesh(leverPivot, new THREE.SphereGeometry(0.065, 16, 12), matBrass, 0, 0.26, 0.15, 'startLever');
  group.add(startLeverGroup);

  /* ------------------------------ parts meta ------------------------------ */
  const parts = [
    {
      id: 'cylinder',
      name: '音筒',
      en: 'PIN CYLINDER',
      role: '音筒表面按旋律排布音钉，随轴旋转依次拨动音梳齿；每转一圈，就是一遍完整的曲子。',
      material: '黄铜筒身 · 钢质转轴 · 黄铜轴承座',
      fact: '36 音梳的音筒通常以约 2.5 RPM 旋转，一圈约 24 秒，正好装下一段完整旋律。',
      label: '音筒',
      showLabel: true,
      group: cylinderGroup,
      labelAnchor: new THREE.Vector3(-1.86, 2.1, -0.05),
      center: new THREE.Vector3(0, CYL_AXIS_Y, CYL_AXIS_Z),
    },
    {
      id: 'comb',
      name: '音梳',
      en: 'NOTE COMB',
      role: '36 根长度递减的钢齿排成梳状，被音钉拨动后以各自的固有频率振动发声。',
      material: '蓝钢齿片 · 钢制梳座 · 黄铜压板',
      fact: '齿越长音越低：最长的低音齿约 13 厘米，最短的高音齿不足 10 厘米。',
      label: '音梳',
      showLabel: true,
      group: combGroup,
      labelAnchor: new THREE.Vector3(1.92, 1.62, 1.55),
      center: new THREE.Vector3(0, 1.3, 0.9),
    },
    {
      id: 'barrel',
      name: '发条盒',
      en: 'MAINSPRING BARREL',
      role: '盒内的涡卷发条储存弹性势能，松开棘轮后缓慢释放，带动整条齿轮链运转。',
      material: '黄铜盒壳 · 蓝钢涡卷发条 · 钢轴',
      fact: '上满一次发条通常可连续演奏 3–5 分钟；发条越松，转速越慢，所以需要调速器稳住节拍。',
      label: '发条盒',
      showLabel: true,
      group: barrelGroup,
      labelAnchor: new THREE.Vector3(-1.38, 1.5, -2.2),
      center: new THREE.Vector3(BARREL_X, BARREL_Y, BARREL_Z),
    },
    {
      id: 'gears',
      name: '齿轮组',
      en: 'GEAR TRAIN',
      role: '72 齿大齿轮把发条盒的扭矩交给 46 齿音筒齿轮，决定音筒的转速与转向。',
      material: '黄铜精密切削齿轮 · 黄铜轴承柱',
      fact: '传动比 72:46 让音筒比发条盒转得更快；齿距的微小误差都会让旋律走调。',
      label: '齿轮组',
      showLabel: true,
      group: gearsGroup,
      labelAnchor: new THREE.Vector3(2.42, 1.12, -0.82),
      center: new THREE.Vector3(2.16, 1.3, -0.98),
    },
    {
      id: 'governor',
      name: '离心调速器',
      en: 'CENTRIFUGAL GOVERNOR',
      role: '飞球随轴旋转，离心力让它们向外张开，把音筒转速稳定在设定值。',
      material: '黄铜飞球 · 钢轴 · 黄铜小齿轮',
      fact: '调速器是八音盒匀速的秘密：没有它，发条刚上满时旋律会明显偏快。',
      label: '离心调速器',
      showLabel: true,
      group: governorGroup,
      labelAnchor: new THREE.Vector3(2.98, 2.3, 0.22),
      center: new THREE.Vector3(2.5, GOV_Y, GOV_Z),
    },
    {
      id: 'windingKey',
      name: '上弦钥匙',
      en: 'WINDING KEY',
      role: '转动上弦钥匙收紧发条，棘轮与棘爪保证能量只能单向输入、不会倒转。',
      material: '黄铜蝶形钥匙 · 钢制棘轮棘爪',
      fact: '上弦时听到的连续“嗒嗒”声，就是棘爪一齿一齿地卡住棘轮。',
      label: '上弦钥匙',
      showLabel: true,
      group: windingKeyGroup,
      labelAnchor: new THREE.Vector3(3.18, 1.34, -1.74),
      center: new THREE.Vector3(3.0, BARREL_Y, BARREL_Z),
    },
    {
      id: 'startLever',
      name: '启动杆',
      en: 'START LEVER',
      role: '拨动启动杆，接通或断开齿轮组与调速器的传动，让音乐开始或停下。',
      material: '钢质拨杆 · 黄铜基座',
      fact: '启动杆并不切断发条，只是“松开刹车”，让早已蓄满的能量开始流动。',
      label: '启动杆',
      showLabel: false,
      group: startLeverGroup,
      labelAnchor: new THREE.Vector3(1.98, 1.14, 1.72),
      center: new THREE.Vector3(1.72, 0.88, 1.56),
    },
    {
      id: 'bedplate',
      name: '机芯底板',
      en: 'BEDPLATE',
      role: '所有机芯零件的安装基准，轴承柱、齿轮轴与音梳都固定在它上面。',
      material: '黄铜铣削底板 · 黄铜螺丝',
      fact: '底板的平面度决定齿轮啮合与音梳对位精度，是机芯精度的地基。',
      label: '机芯底板',
      showLabel: true,
      group: bedplateGroup,
      labelAnchor: new THREE.Vector3(-3.36, 0.74, 2.42),
      center: new THREE.Vector3(0, 0.6, 0),
    },
    {
      id: 'dome',
      name: '玻璃展柜',
      en: 'GLASS VITRINE',
      role: '黄铜框玻璃展柜既挡灰尘，也把精密的机芯变成一件可以近距离观看的展品。',
      material: '钢化玻璃 · 黄铜边框',
      fact: '取下玻璃罩，就能看到音钉与音梳之间只有零点几毫米的间隙。',
      label: '玻璃展柜',
      showLabel: true,
      group: domeGroup,
      labelAnchor: new THREE.Vector3(-3.34, 2.66, 2.02),
      center: new THREE.Vector3(0, 1.8, 0),
    },
    {
      id: 'plinth',
      name: '木质底座',
      en: 'WOODEN PLINTH',
      role: '胡桃木底座承载整台机芯，同时也是共鸣箱，让钢齿的声音更温润。',
      material: '胡桃实木 · 黄铜包角 · 黄铜铭牌',
      fact: '木质共鸣腔的大小与壁厚会改变音色，这也是八音盒“一盒一音”的原因。',
      label: '木质底座',
      showLabel: true,
      group: plinthGroup,
      labelAnchor: new THREE.Vector3(-3.74, 0.02, 2.86),
      center: new THREE.Vector3(0, -0.05, 0),
    },
  ];

  const views = {
    hero: { pos: [9.2, 5.9, 11.2], target: [0.12, 1.12, 0.0] },
    barrel: { pos: [-7.2, 3.0, 0.2], target: [-1.0, 1.08, -1.55] },
    gears: { pos: [8.8, 4.4, 6.6], target: [2.15, 1.42, -0.55] },
    governor: { pos: [8.6, 4.8, 6.8], target: [2.55, 1.9, 0.12] },
    comb: { pos: [2.0, 3.4, 8.9], target: [0.0, 1.42, 0.65] },
    exploded: { pos: [12.8, 7.9, 14.0], target: [0.2, 1.65, 0.0] },
  };

  /* ------------------------------ runtime state --------------------------- */
  let lastAngle = null;
  let currentTune = null;
  let pins = [];
  let pinMeshes = [];
  let explodeT = 0;
  let cutaway = false;
  let highlightedId = null;
  let windLevel = 0.82;
  let playing = false;

  const originalMaterials = new Map();
  group.traverse((o) => {
    if (o.isMesh) originalMaterials.set(o, o.material);
  });

  /* ------------------------------ API: tune ------------------------------- */
  function setTune(tune) {
    currentTune = tune;
    lastAngle = null;
    for (const m of pinMeshes) {
      pinsGroup.remove(m);
      originalMaterials.delete(m);
    }
    pinMeshes = [];
    pins = [];
    if (!tune) return;

    const pinGeo = new THREE.CylinderGeometry(0.022, 0.011, 0.17, 6);
    for (const note of tune.notes || []) {
      const tooth = note.midi - MIDI_MIN;
      if (tooth < 0 || tooth >= TOOTH_COUNT) continue;
      const pinAngle = TAU * note.t / tune.loopSeconds;
      const beta = tipAngles[tooth] - pinAngle;
      const R = 0.635;
      const m = new THREE.Mesh(pinGeo, matPin);
      m.position.set(toothX(tooth), R * Math.cos(beta), R * Math.sin(beta));
      m.rotation.x = beta;
      m.castShadow = false;
      m.receiveShadow = false;
      m.userData.partId = 'cylinder';
      pinsGroup.add(m);
      originalMaterials.set(m, matPin);
      pinMeshes.push(m);
      pins.push({
        angle: ((pinAngle % TAU) + TAU) % TAU,
        tooth,
        midi: note.midi,
        vel: note.vel ?? 0.85,
      });
    }
    pins.sort((a, b) => a.angle - b.angle);
  }

  function resetAngle(angleRad = 0) {
    lastAngle = angleRad;
  }

  /* ----------------------------- API: update ------------------------------ */
  function triggerPin(pin, out) {
    const t = teeth[pin.tooth];
    if (t) {
      t.amp = 0.058;
      t.phase = 0;
    }
    const pan = (pin.tooth / (TOOTH_COUNT - 1) - 0.5) * 1.2;
    out.push({ midi: pin.midi, tooth: pin.tooth, pan, vel: pin.vel });
  }

  function update(angleRad, dt) {
    const d = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
    // moving parts
    cylinderRotor.rotation.x = angleRad;
    gear46.rotation.x = angleRad;
    gear72.rotation.x = -angleRad * (46 / 72);
    governorGear.rotation.x = -angleRad * (46 / 12);
    govRotor.rotation.x = -angleRad * 6;

    // tine vibration decay
    for (const t of teeth) {
      if (t.amp > 0.0004) {
        t.amp *= Math.exp(-d * 7.5);
        t.phase += d * 62;
        t.mesh.rotation.x = Math.sin(t.phase) * t.amp;
      } else if (t.mesh.rotation.x !== 0) {
        t.mesh.rotation.x = 0;
        t.amp = 0;
      }
    }

    const out = [];
    if (lastAngle === null || !currentTune || pins.length === 0) {
      lastAngle = angleRad;
      return out;
    }
    const prev = lastAngle;
    const delta = angleRad - prev;
    if (!(delta > 0)) {
      lastAngle = angleRad;
      return out;
    }
    if (delta >= TAU) {
      const sorted = pins.slice().sort((a, b) => a.angle - b.angle);
      for (const p of sorted) triggerPin(p, out);
    } else {
      const p0 = ((prev % TAU) + TAU) % TAU;
      const p1 = ((angleRad % TAU) + TAU) % TAU;
      let hits;
      if (p0 <= p1) {
        hits = pins.filter((p) => p.angle > p0 && p.angle <= p1).sort((a, b) => a.angle - b.angle);
      } else {
        hits = pins
          .filter((p) => p.angle > p0 || p.angle <= p1)
          .sort((a, b) => {
            const ka = a.angle > p0 ? a.angle : a.angle + TAU;
            const kb = b.angle > p0 ? b.angle : b.angle + TAU;
            return ka - kb;
          });
      }
      for (const p of hits) triggerPin(p, out);
    }
    lastAngle = angleRad;
    return out;
  }

  /* -------------------------- API: explode/cutaway ------------------------ */
  function setExplode(t) {
    explodeT = Math.max(0, Math.min(1, Number(t) || 0));
    for (const part of parts) {
      const off = EXPLODE_OFFSETS[part.id] || [0, 0, 0];
      part.group.position.set(off[0] * explodeT, off[1] * explodeT, off[2] * explodeT);
    }
  }

  function setCutaway(on) {
    cutaway = !!on;
    // In cutaway mode the whole vitrine (glass + brass frame) is lifted away so
    // nothing crosses the view of the mechanism; barrel and cylinder shells fade.
    domeGroup.visible = !cutaway;
    matGlass.opacity = cutaway ? 0.012 : 0.075;
    matBarrelShell.transparent = cutaway;
    matBarrelShell.opacity = cutaway ? 0.18 : 1;
    matBarrelShell.depthWrite = !cutaway;
    matCylinderShell.transparent = cutaway;
    matCylinderShell.opacity = cutaway ? 0.2 : 1;
    matCylinderShell.depthWrite = !cutaway;
    for (const p of glassPanes) p.renderOrder = cutaway ? 0 : 2;
    matGlass.needsUpdate = true;
    matBarrelShell.needsUpdate = true;
    matCylinderShell.needsUpdate = true;
  }

  function setHighlight(id) {
    for (const [mesh, mat] of originalMaterials) mesh.material = mat;
    highlightedId = id || null;
    if (!highlightedId) return;
    const part = parts.find((p) => p.id === highlightedId);
    if (!part) return;
    part.group.traverse((o) => {
      if (!o.isMesh) return;
      const base = originalMaterials.get(o);
      if (!base || base.transparent) return;
      const clone = base.clone();
      clone.emissive = new THREE.Color(0xffc978);
      clone.emissiveIntensity = 0.42;
      o.material = clone;
    });
  }

  function setWind(level) {
    windLevel = Math.max(0, Math.min(1, Number(level) || 0));
    keyRotor.rotation.x = -windLevel * TAU * 2.5;
    ratchetRotor.rotation.x = -windLevel * TAU * 2.5;
    spring.rotation.x = windLevel * TAU * 0.9;
  }

  function setPlaying(on) {
    playing = !!on;
    leverPivot.rotation.x = playing ? -0.42 : 0.06;
  }

  /* -------------------------------- init ---------------------------------- */
  setExplode(0);
  setCutaway(false);
  setHighlight(null);
  setWind(windLevel);
  setPlaying(false);

  return {
    group,
    parts,
    views,
    update,
    resetAngle,
    setTune,
    setExplode,
    setCutaway,
    setHighlight,
    setWind,
    setPlaying,
  };
}

/* ------------------------------ procedural textures ---------------------- */
function makeWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#4a3222');
  g.addColorStop(0.32, '#38241a');
  g.addColorStop(0.58, '#4c3423');
  g.addColorStop(0.82, '#32201a');
  g.addColorStop(1, '#24150f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  let s = 20261223;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 80; i++) {
    const y0 = rnd() * 512;
    const amp = 5 + rnd() * 15;
    const freq = 0.012 + rnd() * 0.02;
    const phase = rnd() * 10;
    const alpha = 0.04 + rnd() * 0.12;
    ctx.strokeStyle = rnd() < 0.55 ? `rgba(14,8,4,${alpha})` : `rgba(140,98,58,${alpha * 0.85})`;
    ctx.lineWidth = 0.6 + rnd() * 1.8;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 12) {
      const y = y0 + Math.sin(x * freq + phase + i) * amp + Math.sin(x * 0.021 + i * 1.7) * amp * 0.45;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.015 + rnd() * 0.05})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2.4, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.6, 1.3);
  t.anisotropy = 8;
  return t;
}

function makeNameplateTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1024, 256);
  g.addColorStop(0, '#e6c684');
  g.addColorStop(0.42, '#c9a35d');
  g.addColorStop(0.72, '#b18c4b');
  g.addColorStop(1, '#8c6c37');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);
  let s = 77123;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 300; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.015 + rnd() * 0.035})`;
    ctx.lineWidth = 1;
    const y = rnd() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y + (rnd() - 0.5) * 6);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(46,32,14,0.7)';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 992, 224);
  ctx.strokeStyle = 'rgba(255,242,205,0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(27, 27, 970, 202);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2b1f10';
  ctx.font = '600 56px Georgia, "Times New Roman", serif';
  ctx.fillText('TEARDOWN LAB', 512, 104);
  ctx.font = '500 25px "Segoe UI", Arial, sans-serif';
  ctx.fillText('No.01  ·  CYLINDER MUSIC BOX  ·  36 NOTES', 512, 150);
  ctx.font = '500 34px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('机 械 八 音 盒', 512, 205);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
