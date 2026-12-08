import * as THREE from 'three';
import type { BaseFinish } from '../utils/keepsake';
import {
  createBeeswaxSSSMaterial,
  createBeeswaxTextures,
  createBrushedMetalMaps,
  createCabinWindowTexture,
  createCandleGlowTexture,
  createContactShadowTexture,
  createDichroicCrystalStarMaterial,
  createDirectionalSoftShadowTexture,
  createGlassCausticTexture,
  createLinenRunnerMaps,
  createOpticalGlassShellMaterial,
  createPedestalCavityAOMap,
  createPhysicalCandleFlameMaterial,
  createSnowFloorLightingTexture,
  createSnowSurfaceMaps,
  createTableLensCausticTexture,
  createVelvetBumpTexture,
  createWindowFrostTexture,
  createWoodMicroDetailMaps,
  createWoolFabricBumpTexture,
  type EngravedPlaqueMaps,
  FINISH_PALETTES,
  loadPhotographicWalnutTexture,
  loadPhotographicWindowBackdrop,
} from './textures';

export interface MemoryOrnamentRef {
  id: string;
  badge: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  haloMat: THREE.SpriteMaterial;
  halo: THREE.Sprite;
  basePhase: number;
}

export interface SceneRefs {
  globeRoot: THREE.Group;
  turntableGroup: THREE.Group;
  classicTreeGroup: THREE.Group;
  windingKeyGroup: THREE.Group;
  coupleGroup: THREE.Group;
  plaqueMesh: THREE.Mesh;
  envelopeMesh: THREE.Mesh;
  ringBoxLidPivot: THREE.Group;
  ringGroup: THREE.Group;
  candleFlame: THREE.Group;
  candleFlameMat: THREE.ShaderMaterial;
  candleWaxMat: THREE.MeshStandardMaterial;
  candleHalo: THREE.Sprite;
  pedestalCandleShadow: THREE.Mesh;
  candleBaseUmbra: THREE.Mesh;
  opticalShellMat: THREE.ShaderMaterial;
  snowCausticMat: THREE.MeshBasicMaterial;
  tableCausticMat: THREE.MeshBasicMaterial;
  tableCausticMesh: THREE.Mesh;
  fairyLightMaterials: THREE.MeshStandardMaterial[];
  fairyHaloMats: THREE.SpriteMaterial[];
  starMaterial: THREE.ShaderMaterial;
  starMesh: THREE.Mesh;
  starHaloMat: THREE.SpriteMaterial;
  starHalo: THREE.Sprite;
  memoryOrnaments: MemoryOrnamentRef[];
  photoFramePolaroidGroup: THREE.Group;
  photoFrameBrassGroup: THREE.Group;
  photoFramePrintMat: THREE.MeshStandardMaterial;
  streetlampBulbMaterial: THREE.MeshStandardMaterial;
  streetlampPaneMat: THREE.MeshStandardMaterial;
  streetlampHaloMat: THREE.SpriteMaterial;
  cabinWindowMat: THREE.MeshStandardMaterial;
  cabinPorchHaloMat: THREE.SpriteMaterial;
  snowFloorMat: THREE.MeshStandardMaterial;
  pedestalWoodMaterial: THREE.MeshPhysicalMaterial;
  metalMaterial: THREE.MeshPhysicalMaterial;
  glassDomeMaterial: THREE.MeshPhysicalMaterial;
  windowBackdropMat: THREE.MeshBasicMaterial;
  defaultWindowBackdropTex: THREE.Texture;
  interactiveMeshes: THREE.Object3D[];
  disposables: Array<{ dispose: () => void }>;
}

export const DOME_RADIUS = 1.62;
export const DOME_CENTER_Y = 2.08;
export const SNOW_FLOOR_Y = 0.94;

/**
 * Helper to create a grounded soft contact ambient-occlusion disc slightly above a surface.
 */
function addContactShadow(
  parent: THREE.Object3D,
  texture: THREE.CanvasTexture,
  radius: number,
  x: number,
  y: number,
  z: number,
  opacity = 0.48
) {
  const geo = new THREE.CircleGeometry(radius, 28);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.userData.excludeFromAO = true;
  parent.add(mesh);
  return { geo, mat, mesh };
}

/**
 * Helper to create an asymmetric feathered directional soft cast shadow plane (away from candle/key light).
 */
function addDirectionalSoftShadow(
  parent: THREE.Object3D,
  texture: THREE.CanvasTexture,
  width: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  opacity = 0.52
) {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rotY;
  mesh.position.set(x, y, z);
  mesh.userData.excludeFromAO = true;
  parent.add(mesh);
  return { geo, mat, mesh };
}

/**
 * Creates a rounded, beveled jewelry-box extrusion centered on the origin with exact
 * width (X), height (Y), and depth (Z) dimensions.
 */
function createBeveledBoxGeo(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  bevel: number
): THREE.ExtrudeGeometry {
  const hw = Math.max(0.01, (width - bevel * 2) * 0.5);
  const hd = Math.max(0.01, (depth - bevel * 2) * 0.5);
  const r = Math.min(cornerRadius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, height - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the 10-part heirloom turned walnut & brushed brass music box pedestal,
 * beaded brass bezel, curved engraved nameplate, and articulated side winding key.
 */
function buildPedestal(
  finish: BaseFinish,
  pedestalWoodMaterial: THREE.MeshPhysicalMaterial,
  metalMaterial: THREE.MeshPhysicalMaterial,
  plaqueMaps: EngravedPlaqueMaps,
  contactShadowTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
) {
  const group = new THREE.Group();

  // 1. Turned wooden stepped plinth using refined multi-molded LatheGeometry
  // Rotated PI so the radial UV seam sits unseen on the back (-Z)
  const lathePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(1.76, 0.08),
    new THREE.Vector2(1.83, 0.12),
    new THREE.Vector2(1.82, 0.19),
    new THREE.Vector2(1.74, 0.24),
    new THREE.Vector2(1.66, 0.30),
    new THREE.Vector2(1.63, 0.36),
    new THREE.Vector2(1.59, 0.56),
    new THREE.Vector2(1.56, 0.72),
    new THREE.Vector2(1.62, 0.78),
    new THREE.Vector2(1.60, 0.84),
    new THREE.Vector2(1.52, 0.89),
    new THREE.Vector2(1.42, 0.93),
    new THREE.Vector2(0.0, 0.93),
  ];
  const plinthGeo = new THREE.LatheGeometry(lathePoints, 56);
  // Dedicated uv1 channel so the vertical cavity AO map maps 1:1 along the lathe profile
  plinthGeo.setAttribute('uv1', plinthGeo.attributes.uv.clone());
  const plinthMesh = new THREE.Mesh(plinthGeo, pedestalWoodMaterial);
  plinthMesh.rotation.y = Math.PI;
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);
  disposables.push(plinthGeo);

  // 2. Lower decorative turned brass molding ring (tangents computed for brushed anisotropy)
  const lowerRingGeo = new THREE.TorusGeometry(1.75, 0.028, 14, 56);
  lowerRingGeo.computeTangents();
  const lowerRing = new THREE.Mesh(lowerRingGeo, metalMaterial);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = 0.22;
  lowerRing.castShadow = true;
  lowerRing.receiveShadow = true;
  group.add(lowerRing);
  disposables.push(lowerRingGeo);

  // 3. Upper turned brass bezel collar cradling the glass dome
  const bezelGeo = new THREE.TorusGeometry(1.55, 0.048, 16, 56);
  bezelGeo.computeTangents();
  const bezelMesh = new THREE.Mesh(bezelGeo, metalMaterial);
  bezelMesh.rotation.x = Math.PI / 2;
  bezelMesh.position.y = 0.88;
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  group.add(bezelMesh);
  disposables.push(bezelGeo);

  // 4. Instanced antique brass pearl beading encircling the upper bezel lip (44 pearls)
  const beadGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const beadCount = 44;
  const beads = new THREE.InstancedMesh(beadGeo, metalMaterial, beadCount);
  beads.castShadow = true;
  beads.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.595, 0.835, Math.sin(a) * 1.595);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    beads.setMatrixAt(i, dummy.matrix);
  }
  beads.instanceMatrix.needsUpdate = true;
  beads.computeBoundingSphere();
  group.add(beads);
  disposables.push(beadGeo);

  // 5. Inner brass trim lip + dark felt gasket ring under glass meniscus
  const innerLipGeo = new THREE.CylinderGeometry(1.46, 1.50, 0.055, 44);
  innerLipGeo.computeTangents();
  const innerLip = new THREE.Mesh(innerLipGeo, metalMaterial);
  innerLip.position.y = 0.91;
  innerLip.receiveShadow = true;
  group.add(innerLip);

  const gasketGeo = new THREE.TorusGeometry(1.48, 0.016, 8, 44);
  const gasketMat = new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.92 });
  const gasket = new THREE.Mesh(gasketGeo, gasketMat);
  gasket.rotation.x = Math.PI / 2;
  gasket.position.y = 0.935;
  gasket.receiveShadow = true;
  group.add(gasket);
  disposables.push(innerLipGeo, gasketGeo, gasketMat);

  // 6. Four turned brass ball feet grounding the pedestal at y = 0 + individual crisp foot contact AO pips
  const footGeo = new THREE.SphereGeometry(0.11, 18, 14);
  const footCollarGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.05, 16);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const r = 1.56;
    const fx = Math.cos(angle) * r;
    const fz = Math.sin(angle) * r;
    const foot = new THREE.Mesh(footGeo, metalMaterial);
    foot.scale.set(1, 0.65, 1);
    foot.position.set(fx, 0.065, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);

    const collar = new THREE.Mesh(footCollarGeo, metalMaterial);
    collar.position.set(fx, 0.1, fz);
    collar.receiveShadow = true;
    group.add(collar);

    const footAO = addContactShadow(group, contactShadowTex, 0.28, fx, 0.005, fz, 0.78);
    disposables.push(footAO.geo, footAO.mat);
  }
  disposables.push(footGeo, footCollarGeo);

  // 7. Curved horizontally brushed & acid-etched brass nameplate mounted cleanly on front face (+Z)
  const plaqueRadius = 1.622;
  const plaqueGeo = new THREE.CylinderGeometry(
    plaqueRadius,
    plaqueRadius + 0.028,
    0.34,
    40,
    1,
    true,
    -0.46,
    0.92
  );
  plaqueGeo.computeTangents();
  const plaqueMat = new THREE.MeshPhysicalMaterial({
    map: plaqueMaps.map,
    bumpMap: plaqueMaps.bumpMap,
    bumpScale: 0.016,
    roughnessMap: plaqueMaps.roughnessMap,
    metalnessMap: plaqueMaps.metalnessMap,
    metalness: 1.0,
    roughness: 1.0,
    anisotropy: 0.48,
    anisotropyRotation: Math.PI / 2,
    clearcoat: 0.0,
    envMapIntensity: 1.05,
  });
  const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaqueMesh.position.y = 0.52;
  plaqueMesh.receiveShadow = true;
  group.add(plaqueMesh);
  disposables.push(plaqueGeo, plaqueMat);

  // 8. Curved brass bevel frame strip behind plaque + 4 physical 3D dome-head corner rivets
  const frameGeo = new THREE.CylinderGeometry(
    plaqueRadius - 0.01,
    plaqueRadius + 0.022,
    0.38,
    40,
    1,
    true,
    -0.49,
    0.98
  );
  frameGeo.computeTangents();
  const frameMesh = new THREE.Mesh(frameGeo, metalMaterial);
  frameMesh.position.y = 0.52;
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  const rivetGeo = new THREE.SphereGeometry(0.015, 10, 8);
  const rivetCoords: Array<[number, number]> = [
    [-0.405, 0.635],
    [0.405, 0.635],
    [-0.405, 0.405],
    [0.405, 0.405],
  ];
  for (const [theta, ry] of rivetCoords) {
    const tHeight = (0.69 - ry) / 0.34; // linear taper from top to bottom of plaque cylinder
    const rAtY = plaqueRadius + tHeight * 0.028 + 0.004;
    const rivet = new THREE.Mesh(rivetGeo, metalMaterial);
    rivet.position.set(Math.sin(theta) * rAtY, ry, Math.cos(theta) * rAtY);
    rivet.scale.set(1, 1, 0.55);
    rivet.rotation.y = theta;
    group.add(rivet);
  }
  disposables.push(frameGeo, rivetGeo);

  // 9. Articulated Brass Winding Key on the right side (+X)
  const windingKeyGroup = new THREE.Group();
  windingKeyGroup.position.set(1.62, 0.48, 0.0);

  const escGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.05, 24);
  const escMesh = new THREE.Mesh(escGeo, metalMaterial);
  escMesh.rotation.z = Math.PI / 2;
  escMesh.position.set(-0.02, 0, 0);
  windingKeyGroup.add(escMesh);

  const keySpinGroup = new THREE.Group();
  const shaftGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.34, 16);
  const shaft = new THREE.Mesh(shaftGeo, metalMaterial);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.16, 0, 0);
  shaft.castShadow = true;
  keySpinGroup.add(shaft);

  const collarRingGeo = new THREE.TorusGeometry(0.055, 0.016, 10, 20);
  const collarRing = new THREE.Mesh(collarRingGeo, metalMaterial);
  collarRing.rotation.y = Math.PI / 2;
  collarRing.position.set(0.28, 0, 0);
  keySpinGroup.add(collarRing);

  const loopGeo = new THREE.TorusGeometry(0.11, 0.022, 12, 24);
  const topLoop = new THREE.Mesh(loopGeo, metalMaterial);
  topLoop.position.set(0.39, 0.1, 0);
  topLoop.scale.set(1.15, 0.85, 1);
  topLoop.castShadow = true;
  keySpinGroup.add(topLoop);

  const bottomLoop = new THREE.Mesh(loopGeo, metalMaterial);
  bottomLoop.position.set(0.39, -0.1, 0);
  bottomLoop.scale.set(1.15, 0.85, 1);
  bottomLoop.castShadow = true;
  keySpinGroup.add(bottomLoop);

  const bridgeGeo = new THREE.BoxGeometry(0.16, 0.045, 0.035);
  const bridge = new THREE.Mesh(bridgeGeo, metalMaterial);
  bridge.position.set(0.38, 0, 0);
  keySpinGroup.add(bridge);

  windingKeyGroup.add(keySpinGroup);
  group.add(windingKeyGroup);

  // Invisible generous hitbox for clicking the winding key
  const keyHitGeo = new THREE.SphereGeometry(0.34, 10, 10);
  const keyHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const keyHit = new THREE.Mesh(keyHitGeo, keyHitMat);
  keyHit.position.set(0.25, 0, 0);
  keyHit.userData.action = 'music';
  keyHit.userData.label = '发条八音盒';
  windingKeyGroup.add(keyHit);

  disposables.push(escGeo, shaftGeo, collarRingGeo, loopGeo, bridgeGeo, keyHitGeo, keyHitMat);

  return {
    pedestalGroup: group,
    plaqueMesh,
    windingKeyGroup: keySpinGroup,
    keyHit,
    palette: FINISH_PALETTES[finish],
  };
}

/**
 * Builds an ultra-detailed flocked miniature Norway spruce Christmas tree:
 * woody bark trunk, dark foliage core, 180 instanced drooping pine-bough fronds,
 * 72 snow-flocked tips, catenary golden tinsel garland, 34 glossy blown-glass baubles,
 * 42 twinkling micro-LED fairy lights with soft optical glow sprites, and brass star topper.
 */
function buildChristmasTree(
  metalMaterial: THREE.MeshStandardMaterial,
  snowMat: THREE.MeshStandardMaterial,
  glowTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
) {
  const tree = new THREE.Group();

  // 1. Bark trunk + dark recessed interior bough core (prevents light leaks)
  const trunkGeo = new THREE.CylinderGeometry(0.052, 0.095, 0.44, 12);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x352013,
    roughness: 0.94,
    metalness: 0.0,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.22;
  trunk.castShadow = true;
  tree.add(trunk);

  const coreGeo = new THREE.ConeGeometry(0.36, 1.38, 12);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x091c12,
    roughness: 0.95,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 0.98;
  tree.add(core);
  disposables.push(trunkGeo, trunkMat, coreGeo, coreMat);

  // 2. 180 Instanced organic drooping pine bough frond sprays in spiral whorls
  const frondGeo = new THREE.ConeGeometry(0.088, 0.34, 6);
  // Orient cone pointing outward along +Z with gentle organic droop
  frondGeo.rotateX(Math.PI / 2);
  frondGeo.translate(0, 0, 0.14);
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });

  const frondCount = 180;
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, frondCount);
  fronds.castShadow = true;
  fronds.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const greens = [
    new THREE.Color(0x0c2818),
    new THREE.Color(0x113621),
    new THREE.Color(0x081e12),
    new THREE.Color(0x164028),
    new THREE.Color(0x0f301d),
  ];

  for (let i = 0; i < frondCount; i++) {
    const t = i / frondCount; // 0 = bottom, 1 = crown
    const y = 0.28 + t * 1.38;
    const baseRadius = (1 - Math.pow(t, 0.88)) * 0.44 + 0.03;
    const angle = i * 2.399963 + Math.sin(i * 1.7) * 0.18;
    const scaleR = (1 - t * 0.68) * (0.88 + ((i * 29) % 10) * 0.032);

    dummy.position.set(
      Math.cos(angle) * (baseRadius * 0.38),
      y,
      Math.sin(angle) * (baseRadius * 0.38)
    );
    dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    // Lower boughs droop more heavily under snow; top shoots reach upward
    dummy.rotateX(0.46 - t * 0.56 + (((i * 13) % 7) - 3) * 0.04);
    dummy.scale.set(scaleR * 1.05, scaleR * 0.65, scaleR * 1.32);
    dummy.updateMatrix();
    fronds.setMatrixAt(i, dummy.matrix);
    fronds.setColorAt(i, greens[i % greens.length]);
  }
  fronds.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  fronds.computeBoundingSphere();
  tree.add(fronds);
  disposables.push(frondGeo, frondMat);

  // 3. 76 Instanced soft snow-flocked tufts resting atop outer bough tips
  const flockGeo = new THREE.SphereGeometry(0.056, 7, 6);
  flockGeo.scale(1.15, 0.46, 1.35);
  const flockCount = 76;
  const flocks = new THREE.InstancedMesh(flockGeo, snowMat, flockCount);
  for (let i = 0; i < flockCount; i++) {
    const t = i / flockCount;
    const y = 0.32 + t * 1.34;
    const r = (1 - Math.pow(t, 0.88)) * 0.48 + 0.04;
    const angle = i * 2.399963 + 0.4;
    const sc = (1 - t * 0.62) * (0.85 + ((i * 17) % 8) * 0.05);
    dummy.position.set(Math.cos(angle) * r * 0.88, y + 0.015, Math.sin(angle) * r * 0.88);
    dummy.rotation.set(0.18 - t * 0.14, -angle, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    flocks.setMatrixAt(i, dummy.matrix);
  }
  flocks.instanceMatrix.needsUpdate = true;
  flocks.computeBoundingSphere();
  tree.add(flocks);
  disposables.push(flockGeo);

  // 4. Delicate spiraled golden beaded garland draping smoothly around the tree
  const garlandPts: THREE.Vector3[] = [];
  const garlandTurns = 4.6;
  const garlandSteps = 84;
  for (let i = 0; i <= garlandSteps; i++) {
    const t = i / garlandSteps;
    const y = 0.30 + t * 1.26;
    const r = (1 - Math.pow(t, 0.9)) * 0.51 + 0.04;
    const a = t * Math.PI * 2 * garlandTurns;
    const droop = Math.sin(t * Math.PI * 2 * garlandTurns * 2.5) * 0.022;
    garlandPts.push(new THREE.Vector3(Math.cos(a) * r, y - Math.abs(droop), Math.sin(a) * r));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
  const garlandGeo = new THREE.TubeGeometry(garlandCurve, 90, 0.008, 6, false);
  const garland = new THREE.Mesh(garlandGeo, metalMaterial);
  tree.add(garland);
  disposables.push(garlandGeo);

  // 5. Instanced blown-glass Christmas ornaments (34 glossy ruby, champagne & antique bronze baubles)
  const baubleGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const baubleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.9,
    envMapIntensity: 1.45,
  });
  const baubleCount = 34;
  const baubles = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleCount);
  const palette = [
    new THREE.Color(0x8e131b),
    new THREE.Color(0xd2a854),
    new THREE.Color(0x731118),
    new THREE.Color(0xe0cba0),
    new THREE.Color(0x9e632c),
  ];
  for (let i = 0; i < baubleCount; i++) {
    const tNorm = i / baubleCount;
    const h = 0.34 + tNorm * 1.18;
    const radius = (1 - Math.pow(tNorm, 0.9)) * 0.51 + 0.03;
    const angle = i * 2.39996 + 0.9;
    dummy.position.set(Math.cos(angle) * radius, h, Math.sin(angle) * radius);
    dummy.rotation.set(0, 0, 0);
    const sc = (0.78 + (i % 4) * 0.12) * (1 - tNorm * 0.25);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    baubles.setMatrixAt(i, dummy.matrix);
    baubles.setColorAt(i, palette[i % palette.length]);
  }
  baubles.instanceMatrix.needsUpdate = true;
  if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
  baubles.computeBoundingSphere();
  tree.add(baubles);
  disposables.push(baubleGeo, baubleMat);

  // 6. Original subtle fiber-optic warm 2700K micro-pinpoints on the tree body (zero artificial cross-flares)
  const bulbGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const fairyLightMaterials: THREE.MeshStandardMaterial[] = [
    new THREE.MeshStandardMaterial({
      color: 0xdcc092,
      emissive: 0xc97e28,
      emissiveIntensity: 0.40,
      roughness: 0.28,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xd2ae78,
      emissive: 0xb5661c,
      emissiveIntensity: 0.36,
      roughness: 0.28,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xe2c89d,
      emissive: 0xd2923d,
      emissiveIntensity: 0.44,
      roughness: 0.28,
    }),
  ];
  const fairyHaloColors = [0xffbe68, 0xffa842, 0xffd288];
  const fairyHaloMats = fairyHaloColors.map(
    (hex) =>
      new THREE.SpriteMaterial({
        map: glowTex,
        color: hex,
        transparent: true,
        opacity: 0.032,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
  );
  // Smooth natural radial halo for the tree-top star (zero artificial cross-spike sticker)
  const starHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd288,
    transparent: true,
    opacity: 0.04,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(bulbGeo, ...fairyLightMaterials, ...fairyHaloMats, starHaloMat);

  const totalBulbs = 40;
  for (let i = 0; i < totalBulbs; i++) {
    const tNorm = i / totalBulbs;
    const h = 0.28 + tNorm * 1.28;
    const radius = (1 - Math.pow(tNorm, 0.88)) * 0.52 + 0.04;
    const angle = tNorm * Math.PI * 10.2 + 0.35;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    const circuit = i % 3;
    const bulb = new THREE.Mesh(bulbGeo, fairyLightMaterials[circuit]);
    bulb.position.set(bx, h, bz);
    tree.add(bulb);

    // Subtle soft filament pinpoint halation on every second bulb
    if (i % 2 === 0) {
      const sp = new THREE.Sprite(fairyHaloMats[circuit]);
      sp.position.set(bx, h, bz);
      sp.scale.set(0.068, 0.068, 1);
      tree.add(sp);
    }
  }

  // 7. 20-facet diamond-cut dichroic lead-crystal glass star topper (translucent faceted glass with rainbow dispersion)
  const outerR = 0.125;
  const innerR = 0.050;
  const apexZ = 0.044;
  const ringPts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    ringPts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const starPositions: number[] = [];
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = ringPts[i];
    const [x2, y2] = ringPts[(i + 1) % 10];
    // Front diamond facet triangle (apex -> p1 -> p2)
    starPositions.push(0, 0, apexZ, x1, y1, 0, x2, y2, 0);
    // Back diamond facet triangle (apex -> p2 -> p1)
    starPositions.push(0, 0, -apexZ, x2, y2, 0, x1, y1, 0);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  starGeo.computeVertexNormals();

  const starMaterial = createDichroicCrystalStarMaterial();
  const starMesh = new THREE.Mesh(starGeo, starMaterial);
  starMesh.position.y = 1.81;
  starMesh.renderOrder = 6;
  starMesh.userData.excludeFromAO = true;
  tree.add(starMesh);

  const starHalo = new THREE.Sprite(starHaloMat);
  starHalo.position.set(0, 1.81, 0.02);
  starHalo.scale.set(0.24, 0.24, 1);
  starHalo.renderOrder = 5;
  tree.add(starHalo);

  const stemGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.09, 10);
  const stem = new THREE.Mesh(stemGeo, metalMaterial);
  stem.position.y = 1.70;
  tree.add(stem);

  // 8. Five Handcrafted Clickable Commemorative Memory Ornaments on Front-Facing Boughs
  const memoryOrnaments: MemoryOrnamentRef[] = [];
  const hookGeo = new THREE.TorusGeometry(0.015, 0.0038, 6, 14);
  const ornamentHitGeo = new THREE.SphereGeometry(0.092, 10, 8);
  const ornamentHitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hookGeo, ornamentHitGeo, ornamentHitMat);

  const ornamentSpecs: Array<{
    id: string;
    badge: string;
    kind: 'bell' | 'snowflake' | 'heart' | 'star' | 'ticket';
    pos: [number, number, number];
    rotY: number;
    haloHex: number;
  }> = [
    { id: 'first-meet', badge: '初遇铜铃', kind: 'bell', pos: [-0.18, 0.56, 0.44], rotY: -0.35, haloHex: 0xffd27a },
    { id: 'first-snow', badge: '初雪雪花', kind: 'snowflake', pos: [-0.15, 0.96, 0.34], rotY: -0.3, haloHex: 0xb8e4ff },
    { id: 'anniversary-heart', badge: '绯红心锁', kind: 'heart', pos: [0.17, 0.77, 0.39], rotY: 0.38, haloHex: 0xff8ea0 },
    { id: 'first-trip', badge: '极光星辰', kind: 'star', pos: [0.13, 1.18, 0.25], rotY: 0.32, haloHex: 0x8be2f2 },
    { id: 'future-ticket', badge: '未来车票', kind: 'ticket', pos: [-0.03, 1.36, 0.21], rotY: 0.08, haloHex: 0xf4cf92 },
  ];

  // Shared miniature sculpted ornament geometries
  const bellGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.044),
      new THREE.Vector2(0.018, 0.038),
      new THREE.Vector2(0.028, 0.015),
      new THREE.Vector2(0.042, -0.025),
      new THREE.Vector2(0.048, -0.038),
      new THREE.Vector2(0.036, -0.04),
    ],
    16
  );
  const clapperGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    emissive: 0x8a5812,
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.92,
  });

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.038);
  heartShape.bezierCurveTo(-0.046, -0.008, -0.048, 0.034, -0.02, 0.038);
  heartShape.bezierCurveTo(-0.006, 0.04, 0, 0.026, 0, 0.02);
  heartShape.bezierCurveTo(0, 0.026, 0.006, 0.04, 0.02, 0.038);
  heartShape.bezierCurveTo(0.048, 0.034, 0.046, -0.008, 0, -0.038);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  heartGeo.center();
  const heartMat = new THREE.MeshPhysicalMaterial({
    color: 0xb6182c,
    emissive: 0x6b0b18,
    emissiveIntensity: 0.34,
    roughness: 0.16,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });

  const flakeArmGeo = new THREE.BoxGeometry(0.088, 0.01, 0.008);
  const flakeHubGeo = new THREE.OctahedronGeometry(0.018, 0);
  const flakeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2ff,
    emissive: 0x4f8cb8,
    emissiveIntensity: 0.38,
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 1.0,
  });

  const charmStarShape = new THREE.Shape();
  for (let s = 0; s < 10; s++) {
    const r = s % 2 === 0 ? 0.046 : 0.02;
    const a = (s * Math.PI) / 5 + Math.PI / 2;
    if (s === 0) charmStarShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else charmStarShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  charmStarShape.closePath();
  const charmStarGeo = new THREE.ExtrudeGeometry(charmStarShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  charmStarGeo.center();
  const charmStarMat = new THREE.MeshPhysicalMaterial({
    color: 0x67b8de,
    emissive: 0x1c6b8c,
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.52,
    clearcoat: 1.0,
  });

  const ticketGeo = new THREE.BoxGeometry(0.072, 0.048, 0.012);
  const ticketWaxGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.016, 12);
  ticketWaxGeo.rotateX(Math.PI / 2);
  const ticketMat = new THREE.MeshStandardMaterial({
    color: 0xe6cda0,
    emissive: 0x7c5826,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.35,
  });

  disposables.push(
    bellGeo,
    clapperGeo,
    bellMat,
    heartGeo,
    heartMat,
    flakeArmGeo,
    flakeHubGeo,
    flakeMat,
    charmStarGeo,
    charmStarMat,
    ticketGeo,
    ticketWaxGeo,
    ticketMat
  );

  ornamentSpecs.forEach((spec, idx) => {
    const charmGroup = new THREE.Group();
    charmGroup.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    charmGroup.rotation.y = spec.rotY;

    const hook = new THREE.Mesh(hookGeo, metalMaterial);
    hook.position.y = 0.05;
    charmGroup.add(hook);

    if (spec.kind === 'bell') {
      const bell = new THREE.Mesh(bellGeo, bellMat);
      const clapper = new THREE.Mesh(clapperGeo, metalMaterial);
      clapper.position.y = -0.04;
      charmGroup.add(bell, clapper);
    } else if (spec.kind === 'heart') {
      const heart = new THREE.Mesh(heartGeo, heartMat);
      charmGroup.add(heart);
    } else if (spec.kind === 'snowflake') {
      for (let k = 0; k < 3; k++) {
        const arm = new THREE.Mesh(flakeArmGeo, flakeMat);
        arm.rotation.z = (k * Math.PI) / 3;
        charmGroup.add(arm);
      }
      const hub = new THREE.Mesh(flakeHubGeo, flakeMat);
      charmGroup.add(hub);
    } else if (spec.kind === 'star') {
      const st = new THREE.Mesh(charmStarGeo, charmStarMat);
      charmGroup.add(st);
    } else {
      const tkt = new THREE.Mesh(ticketGeo, ticketMat);
      tkt.rotation.z = -0.14;
      const sealDot = new THREE.Mesh(ticketWaxGeo, heartMat);
      sealDot.position.set(0, 0, 0.004);
      charmGroup.add(tkt, sealDot);
    }

    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: spec.haloHex,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(0.17, 0.17, 1);
    halo.position.set(0, 0, 0.012);
    halo.renderOrder = 6;
    charmGroup.add(halo);
    disposables.push(haloMat);

    const hitMesh = new THREE.Mesh(ornamentHitGeo, ornamentHitMat);
    hitMesh.userData = {
      action: 'memory',
      memoryId: spec.id,
      label: `回忆挂饰 · ${spec.badge}`,
      excludeFromAO: true,
    };
    charmGroup.add(hitMesh);

    tree.add(charmGroup);
    memoryOrnaments.push({
      id: spec.id,
      badge: spec.badge,
      group: charmGroup,
      hitMesh,
      haloMat,
      halo,
      basePhase: idx * 1.37,
    });
  });

  // Click hitbox for toggling tree light mode
  const hitGeo = new THREE.ConeGeometry(0.58, 1.65, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const treeHit = new THREE.Mesh(hitGeo, hitMat);
  treeHit.position.y = 0.94;
  treeHit.userData.action = 'tree';
  treeHit.userData.label = '圣诞树灯串';
  tree.add(treeHit);

  disposables.push(starGeo, starMaterial, stemGeo, hitGeo, hitMat);

  return {
    tree,
    fairyLightMaterials,
    fairyHaloMats,
    starMaterial,
    starMesh,
    starHaloMat,
    starHalo,
    memoryOrnaments,
    treeHit,
  };
}

/**
 * Builds the heirloom hand-painted matte-porcelain couple figurines standing tenderly
 * close together, holding hands beneath the glowing winter streetlamp.
 */
function buildCoupleFigurines(
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
) {
  const couple = new THREE.Group();

  // Tactile wool knit & woven tweed micro-bump for coats & scarves
  const woolBump = createWoolFabricBumpTexture(maxAnisotropy);

  // Hand-painted European bisque porcelain & fine woven wool finishes
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xecd0b6,
    roughness: 0.38,
    metalness: 0.0,
    envMapIntensity: 0.9,
  });
  const hairDarkMat = new THREE.MeshStandardMaterial({ color: 0x1b110d, roughness: 0.56 });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e120c,
    roughness: 0.26,
    metalness: 0.14,
    envMapIntensity: 1.4,
  });
  const hisCoatMat = new THREE.MeshStandardMaterial({
    color: 0x152233,
    bumpMap: woolBump,
    bumpScale: 0.016,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hisScarfMat = new THREE.MeshStandardMaterial({
    color: 0x163d28,
    bumpMap: woolBump,
    bumpScale: 0.02,
    roughness: 0.92,
  });
  const herCoatMat = new THREE.MeshStandardMaterial({
    color: 0x6b121b,
    bumpMap: woolBump,
    bumpScale: 0.016,
    roughness: 0.84,
    metalness: 0.02,
  });
  const herScarfMat = new THREE.MeshStandardMaterial({
    color: 0xeadcc4,
    bumpMap: woolBump,
    bumpScale: 0.018,
    roughness: 0.92,
  });
  const mittenMat = new THREE.MeshStandardMaterial({
    color: 0xb58646,
    bumpMap: woolBump,
    bumpScale: 0.014,
    roughness: 0.88,
  });
  const furTrimMat = new THREE.MeshStandardMaterial({ color: 0xf2e9dc, roughness: 0.94 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 0.12 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xdf877a, roughness: 0.68 });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xe3bd6e,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.6,
  });

  disposables.push(
    woolBump,
    skinMat,
    hairDarkMat,
    bootMat,
    hisCoatMat,
    hisScarfMat,
    herCoatMat,
    herScarfMat,
    mittenMat,
    furTrimMat,
    eyeMat,
    cheekMat,
    buttonMat
  );

  const bootGeo = new THREE.CapsuleGeometry(0.027, 0.07, 6, 10);
  const headGeo = new THREE.SphereGeometry(0.064, 20, 18);
  const neckGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.045, 10);
  const scarfRingGeo = new THREE.TorusGeometry(0.056, 0.021, 10, 22);
  const armGeo = new THREE.CapsuleGeometry(0.021, 0.155, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.023, 10, 10);
  const eyeGeo = new THREE.SphereGeometry(0.007, 8, 8);
  const cheekGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const btnGeo = new THREE.SphereGeometry(0.009, 8, 8);
  disposables.push(bootGeo, headGeo, neckGeo, scarfRingGeo, armGeo, handGeo, eyeGeo, cheekGeo, btnGeo);

  // --- Partner A (Left, tailored charcoal-navy winter overcoat, forest knit scarf & ribbed beanie) ---
  const he = new THREE.Group();
  he.position.set(-0.105, 0, 0);
  he.rotation.y = 0.22;

  const lBootA = new THREE.Mesh(bootGeo, bootMat);
  lBootA.position.set(-0.036, 0.06, 0.01);
  const rBootA = new THREE.Mesh(bootGeo, bootMat);
  rBootA.position.set(0.036, 0.06, 0.01);
  he.add(lBootA, rBootA);

  // Graceful tailored overcoat with sculpted shoulders & flared hem
  const hisCoatGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.11),
      new THREE.Vector2(0.102, 0.11),
      new THREE.Vector2(0.094, 0.25),
      new THREE.Vector2(0.088, 0.37),
      new THREE.Vector2(0.104, 0.46),
      new THREE.Vector2(0.072, 0.51),
      new THREE.Vector2(0.036, 0.53),
      new THREE.Vector2(0.0, 0.53),
    ],
    24
  );
  const hisCoat = new THREE.Mesh(hisCoatGeo, hisCoatMat);
  hisCoat.castShadow = true;
  he.add(hisCoat);
  disposables.push(hisCoatGeo);

  // Subtle wool coat lapels
  const lapelGeo = new THREE.BoxGeometry(0.028, 0.11, 0.014);
  [-0.028, 0.028].forEach((lx) => {
    const lapel = new THREE.Mesh(lapelGeo, hisCoatMat);
    lapel.position.set(lx, 0.44, 0.088);
    lapel.rotation.z = lx > 0 ? -0.25 : 0.25;
    he.add(lapel);
  });
  disposables.push(lapelGeo);

  // Scarf + organic draped scarf tail
  const hisScarf = new THREE.Mesh(scarfRingGeo, hisScarfMat);
  hisScarf.rotation.x = Math.PI / 2;
  hisScarf.position.y = 0.525;
  he.add(hisScarf);

  const scarfCurveA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.035, 0.52, 0.068),
    new THREE.Vector3(-0.044, 0.44, 0.096),
    new THREE.Vector3(-0.052, 0.35, 0.102),
  ]);
  const scarfTailAGeo = new THREE.TubeGeometry(scarfCurveA, 10, 0.017, 6, false);
  const hisScarfTail = new THREE.Mesh(scarfTailAGeo, hisScarfMat);
  he.add(hisScarfTail);
  disposables.push(scarfTailAGeo);

  const hisNeck = new THREE.Mesh(neckGeo, skinMat);
  hisNeck.position.y = 0.55;
  he.add(hisNeck);

  // Head subtly angled toward Partner B
  const hisHeadGroup = new THREE.Group();
  hisHeadGroup.position.set(0.004, 0.608, 0);
  hisHeadGroup.rotation.y = 0.18;
  hisHeadGroup.rotation.z = -0.06;

  const hisHead = new THREE.Mesh(headGeo, skinMat);
  hisHead.scale.set(0.96, 1.06, 0.98);
  hisHead.castShadow = true;
  hisHeadGroup.add(hisHead);

  // Hair fringe peeking below knit beanie
  const hisHairGeo = new THREE.SphereGeometry(0.066, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const hisHair = new THREE.Mesh(hisHairGeo, hairDarkMat);
  hisHair.position.set(0, 0.004, -0.006);
  hisHeadGroup.add(hisHair);

  const beanieGeo = new THREE.SphereGeometry(0.069, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const beanie = new THREE.Mesh(beanieGeo, hisScarfMat);
  beanie.position.y = 0.012;
  beanie.rotation.x = -0.22;
  hisHeadGroup.add(beanie);

  const beanieCuffGeo = new THREE.TorusGeometry(0.064, 0.012, 8, 22);
  const beanieCuff = new THREE.Mesh(beanieCuffGeo, hisScarfMat);
  beanieCuff.rotation.x = Math.PI / 2 - 0.22;
  beanieCuff.position.set(0, 0.015, -0.004);
  hisHeadGroup.add(beanieCuff);

  const pomGeo = new THREE.SphereGeometry(0.02, 10, 10);
  const pom = new THREE.Mesh(pomGeo, herScarfMat);
  pom.position.set(0, 0.088, -0.02);
  hisHeadGroup.add(pom);

  [-0.021, 0.021].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.004, 0.059);
    hisHeadGroup.add(eye);
  });
  he.add(hisHeadGroup);
  disposables.push(hisHairGeo, beanieGeo, beanieCuffGeo, pomGeo);

  // Brass coat buttons
  [0.24, 0.31, 0.38].forEach((by) => {
    const btn = new THREE.Mesh(btnGeo, buttonMat);
    btn.position.set(0, by, 0.095);
    he.add(btn);
  });

  // Arms
  const hisLeftArm = new THREE.Mesh(armGeo, hisCoatMat);
  hisLeftArm.position.set(-0.104, 0.39, 0.01);
  hisLeftArm.rotation.z = 0.16;
  he.add(hisLeftArm);

  const hisRightArm = new THREE.Mesh(armGeo, hisCoatMat);
  hisRightArm.position.set(0.098, 0.38, 0.032);
  hisRightArm.rotation.z = -0.34;
  hisRightArm.rotation.x = -0.26;
  he.add(hisRightArm);

  couple.add(he);

  // --- Partner B (Right, belted crimson wool A-line coat, cream cashmere scarf, wavy hair & beret) ---
  const she = new THREE.Group();
  she.position.set(0.102, 0, 0.012);
  she.rotation.y = -0.24;

  const lBootB = new THREE.Mesh(bootGeo, bootMat);
  lBootB.position.set(-0.032, 0.055, 0.008);
  const rBootB = new THREE.Mesh(bootGeo, bootMat);
  rBootB.position.set(0.032, 0.055, 0.008);
  she.add(lBootB, rBootB);

  // Graceful belted A-line winter coat
  const herCoatGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.095),
      new THREE.Vector2(0.132, 0.095),
      new THREE.Vector2(0.102, 0.23),
      new THREE.Vector2(0.072, 0.34),
      new THREE.Vector2(0.088, 0.43),
      new THREE.Vector2(0.056, 0.475),
      new THREE.Vector2(0.028, 0.49),
      new THREE.Vector2(0.0, 0.49),
    ],
    24
  );
  const herCoat = new THREE.Mesh(herCoatGeo, herCoatMat);
  herCoat.castShadow = true;
  she.add(herCoat);

  const beltGeo = new THREE.TorusGeometry(0.073, 0.009, 8, 22);
  const belt = new THREE.Mesh(beltGeo, bootMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.34;
  she.add(belt);

  const furHemGeo = new THREE.TorusGeometry(0.128, 0.016, 8, 24);
  const furHem = new THREE.Mesh(furHemGeo, furTrimMat);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.098;
  she.add(furHem);
  disposables.push(herCoatGeo, beltGeo, furHemGeo);

  // Cream cashmere scarf + draped tail
  const herScarf = new THREE.Mesh(scarfRingGeo, herScarfMat);
  herScarf.rotation.x = Math.PI / 2;
  herScarf.scale.setScalar(0.9);
  herScarf.position.y = 0.485;
  she.add(herScarf);

  const scarfCurveB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.032, 0.48, 0.062),
    new THREE.Vector3(0.042, 0.40, 0.088),
    new THREE.Vector3(0.050, 0.32, 0.086),
  ]);
  const scarfTailBGeo = new THREE.TubeGeometry(scarfCurveB, 10, 0.015, 6, false);
  const herScarfTail = new THREE.Mesh(scarfTailBGeo, herScarfMat);
  she.add(herScarfTail);
  disposables.push(scarfTailBGeo);

  const herNeck = new THREE.Mesh(neckGeo, skinMat);
  herNeck.scale.setScalar(0.88);
  herNeck.position.y = 0.51;
  she.add(herNeck);

  // Head tilted tenderly slightly toward Partner A
  const herHeadGroup = new THREE.Group();
  herHeadGroup.position.set(-0.008, 0.562, 0);
  herHeadGroup.rotation.y = -0.16;
  herHeadGroup.rotation.z = 0.08;

  const herHead = new THREE.Mesh(headGeo, skinMat);
  herHead.scale.set(0.92, 1.02, 0.94);
  herHead.castShadow = true;
  herHeadGroup.add(herHead);

  // Layered flowing dark hair + side framing locks
  const hairBackGeo = new THREE.SphereGeometry(0.066, 16, 14);
  const hairBack = new THREE.Mesh(hairBackGeo, hairDarkMat);
  hairBack.scale.set(1.06, 1.38, 0.84);
  hairBack.position.set(0.004, -0.025, -0.024);
  herHeadGroup.add(hairBack);

  const hairLockGeo = new THREE.CapsuleGeometry(0.016, 0.075, 5, 8);
  [-0.048, 0.048].forEach((hx) => {
    const lock = new THREE.Mesh(hairLockGeo, hairDarkMat);
    lock.position.set(hx, -0.035, 0.014);
    lock.rotation.z = hx > 0 ? -0.14 : 0.14;
    herHeadGroup.add(lock);
  });

  const beretGeo = new THREE.SphereGeometry(0.076, 18, 12);
  const beret = new THREE.Mesh(beretGeo, herCoatMat);
  beret.scale.set(1.08, 0.42, 1.08);
  beret.position.set(0.014, 0.056, -0.006);
  beret.rotation.z = -0.28;
  herHeadGroup.add(beret);

  [-0.019, 0.019].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.002, 0.056);
    herHeadGroup.add(eye);
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.1, 0.65, 0.45);
    cheek.position.set(ex * 1.48, -0.014, 0.053);
    herHeadGroup.add(cheek);
  });
  she.add(herHeadGroup);
  disposables.push(hairBackGeo, hairLockGeo, beretGeo);

  // Arms
  const herLeftArm = new THREE.Mesh(armGeo, herCoatMat);
  herLeftArm.scale.setScalar(0.9);
  herLeftArm.position.set(-0.088, 0.365, 0.03);
  herLeftArm.rotation.z = 0.38;
  herLeftArm.rotation.x = -0.26;
  she.add(herLeftArm);

  const herRightArm = new THREE.Mesh(armGeo, herCoatMat);
  herRightArm.scale.setScalar(0.9);
  herRightArm.position.set(0.094, 0.36, 0.01);
  herRightArm.rotation.z = -0.18;
  she.add(herRightArm);

  couple.add(she);

  // Clasped mittened hands warmly held between them
  const claspedHand = new THREE.Mesh(handGeo, mittenMat);
  claspedHand.scale.set(1.38, 0.94, 1.1);
  claspedHand.position.set(0.0, 0.315, 0.072);
  couple.add(claspedHand);

  return couple;
}

/**
 * Builds a vintage cast-iron European streetlamp with ornate lantern bars, glowing filament bulb,
 * warm optical lantern halo, and snow-dusted cap.
 */
function buildStreetlamp(
  snowMat: THREE.MeshStandardMaterial,
  glowTex: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
) {
  const lamp = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d21,
    roughness: 0.44,
    metalness: 0.82,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xd8b67c,
    emissive: 0xc27222,
    emissiveIntensity: 0.38,
    roughness: 0.28,
  });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0xbfa374,
    emissive: 0xa6621c,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.76,
    roughness: 0.30,
  });
  const lanternHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffab4a,
    transparent: true,
    opacity: 0.03,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(ironMat, bulbMat, glassPaneMat, lanternHaloMat);

  const baseGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.095, 0),
      new THREE.Vector2(0.088, 0.06),
      new THREE.Vector2(0.056, 0.12),
      new THREE.Vector2(0.044, 0.24),
      new THREE.Vector2(0.036, 0.26),
    ],
    12
  );
  const base = new THREE.Mesh(baseGeo, ironMat);
  lamp.add(base);

  const postGeo = new THREE.CylinderGeometry(0.02, 0.034, 1.08, 10);
  const post = new THREE.Mesh(postGeo, ironMat);
  post.position.y = 0.78;
  post.castShadow = true;
  lamp.add(post);

  const barGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.24, 8);
  const bar = new THREE.Mesh(barGeo, ironMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.2;
  lamp.add(bar);

  const lanternGeo = new THREE.CylinderGeometry(0.098, 0.068, 0.21, 6);
  const lantern = new THREE.Mesh(lanternGeo, glassPaneMat);
  lantern.position.y = 1.43;
  lamp.add(lantern);

  const bulbGeo = new THREE.SphereGeometry(0.04, 10, 10);
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.y = 1.42;
  lamp.add(bulb);

  const halo = new THREE.Sprite(lanternHaloMat);
  halo.position.y = 1.43;
  halo.scale.set(0.28, 0.28, 1);
  lamp.add(halo);

  const capGeo = new THREE.ConeGeometry(0.128, 0.11, 6);
  const cap = new THREE.Mesh(capGeo, ironMat);
  cap.position.y = 1.58;
  lamp.add(cap);

  const snowCapGeo = new THREE.ConeGeometry(0.12, 0.075, 6);
  const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
  snowCap.position.y = 1.605;
  lamp.add(snowCap);

  disposables.push(baseGeo, postGeo, barGeo, lanternGeo, bulbGeo, capGeo, snowCapGeo);
  return {
    lamp,
    streetlampBulbMaterial: bulbMat,
    streetlampPaneMat: glassPaneMat,
    streetlampHaloMat: lanternHaloMat,
  };
}

/**
 * Builds a handcrafted miniature Alpine timber log chalet:
 * notched horizontal log walls, cobblestone foundation & chimney, warm hearth-lit windows
 * with snow-laden wooden sills, thick snow roof overhang with translucent crystal icicles,
 * holly-wreathed plank door, warm porch sconce, and delicate rising wisps of chimney smoke.
 */
function buildNordicCabin(
  snowMat: THREE.MeshStandardMaterial,
  woodAlbedo: THREE.Texture,
  woodBump: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
) {
  const cabin = new THREE.Group();

  const logMat = new THREE.MeshStandardMaterial({
    map: woodAlbedo,
    bumpMap: woodBump,
    bumpScale: 0.024,
    color: 0x9b6642,
    roughness: 0.76,
    metalness: 0.03,
    envMapIntensity: 1.15,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b4744,
    roughness: 0.92,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x221108,
    roughness: 0.72,
  });
  const icicleMat = new THREE.MeshStandardMaterial({
    color: 0xdff2ff,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.78,
  });
  const winTex = createCabinWindowTexture(maxAnisotropy);
  const windowMat = new THREE.MeshStandardMaterial({
    map: winTex,
    emissive: 0xc87424,
    emissiveMap: winTex,
    emissiveIntensity: 0.32,
    roughness: 0.34,
  });
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x164526, roughness: 0.84 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x8a151d, roughness: 0.55 });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xc2ccd8,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });

  disposables.push(
    logMat,
    stoneMat,
    trimMat,
    icicleMat,
    winTex,
    windowMat,
    wreathMat,
    ribbonMat,
    smokeMat
  );

  // 1. Stone foundation
  const foundGeo = new THREE.BoxGeometry(0.78, 0.1, 0.64);
  const found = new THREE.Mesh(foundGeo, stoneMat);
  found.position.y = 0.05;
  cabin.add(found);

  // 2. Inner dark cabin core + stacked horizontal round notched timber logs!
  const bodyGeo = new THREE.BoxGeometry(0.68, 0.44, 0.54);
  const body = new THREE.Mesh(bodyGeo, trimMat);
  body.position.y = 0.32;
  body.castShadow = true;
  body.receiveShadow = true;
  cabin.add(body);

  const logLenXGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.80, 10);
  logLenXGeo.rotateZ(Math.PI / 2);
  const logLenZGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.66, 10);
  logLenZGeo.rotateX(Math.PI / 2);

  for (let row = 0; row < 7; row++) {
    const ly = 0.125 + row * 0.064;
    // Front & back logs
    [-0.275, 0.275].forEach((lz) => {
      const l = new THREE.Mesh(logLenXGeo, logMat);
      l.position.set(0, ly, lz);
      cabin.add(l);
    });
    // Left & right interlocking logs (offset half a log height!)
    [-0.345, 0.345].forEach((lx) => {
      const l = new THREE.Mesh(logLenZGeo, logMat);
      l.position.set(lx, ly + 0.032, 0);
      cabin.add(l);
    });
  }

  // 3. Pitched dark-timber gable roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.48, 0);
  roofShape.lineTo(0, 0.40);
  roofShape.lineTo(0.48, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.72,
    bevelEnabled: false,
  });
  roofGeo.center();
  const roof = new THREE.Mesh(roofGeo, trimMat);
  roof.position.set(0, 0.72, 0);
  roof.castShadow = true;
  cabin.add(roof);

  // 4. Thick pillowed snowdrift blanket overhanging the pitched eaves
  const snowRoofShape = new THREE.Shape();
  snowRoofShape.moveTo(-0.52, -0.025);
  snowRoofShape.lineTo(0, 0.43);
  snowRoofShape.lineTo(0.52, -0.025);
  snowRoofShape.lineTo(0.44, -0.05);
  snowRoofShape.lineTo(0, 0.34);
  snowRoofShape.lineTo(-0.44, -0.05);
  snowRoofShape.closePath();
  const snowRoofGeo = new THREE.ExtrudeGeometry(snowRoofShape, {
    depth: 0.76,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.024,
    bevelSegments: 3,
  });
  snowRoofGeo.center();
  const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
  snowRoof.position.set(0, 0.76, 0);
  cabin.add(snowRoof);

  // 5. 14 Glistening crystal icicles hanging along the front & right snow eaves
  const icicleGeo = new THREE.ConeGeometry(0.011, 0.085, 6);
  icicleGeo.rotateX(Math.PI);
  for (let i = 0; i < 7; i++) {
    const zPos = -0.30 + i * 0.10;
    const lenScale = 0.65 + ((i * 23) % 5) * 0.18;
    const icLeft = new THREE.Mesh(icicleGeo, icicleMat);
    icLeft.position.set(-0.47, 0.495 - lenScale * 0.02, zPos);
    icLeft.scale.set(1, lenScale, 1);
    cabin.add(icLeft);

    const icRight = new THREE.Mesh(icicleGeo, icicleMat);
    icRight.position.set(0.47, 0.495 - lenScale * 0.02, zPos);
    icRight.scale.set(1, lenScale * 0.9, 1);
    cabin.add(icRight);
  }

  // 6. Stone chimney + snow cap + rising chimney smoke wisps
  const chimGeo = new THREE.BoxGeometry(0.14, 0.38, 0.14);
  const chim = new THREE.Mesh(chimGeo, stoneMat);
  chim.position.set(0.22, 0.85, -0.12);
  cabin.add(chim);

  const chimSnowGeo = new THREE.BoxGeometry(0.165, 0.048, 0.165);
  const chimSnow = new THREE.Mesh(chimSnowGeo, snowMat);
  chimSnow.position.set(0.22, 1.05, -0.12);
  cabin.add(chimSnow);

  const puffGeo = new THREE.SphereGeometry(0.05, 8, 8);
  [
    [0.22, 1.13, -0.12, 0.72],
    [0.24, 1.22, -0.15, 0.98],
    [0.27, 1.33, -0.19, 1.25],
  ].forEach(([sx, sy, sz, sc]) => {
    const puff = new THREE.Mesh(puffGeo, smokeMat);
    puff.position.set(sx, sy, sz);
    puff.scale.setScalar(sc);
    cabin.add(puff);
  });

  // 7. Paneled timber front door, holly wreath with crimson bow, and warm porch lantern
  const doorGeo = new THREE.BoxGeometry(0.16, 0.28, 0.04);
  const door = new THREE.Mesh(doorGeo, trimMat);
  door.position.set(-0.14, 0.24, 0.30);
  cabin.add(door);

  const wreathGeo = new THREE.TorusGeometry(0.036, 0.012, 8, 16);
  const wreath = new THREE.Mesh(wreathGeo, wreathMat);
  wreath.position.set(-0.14, 0.28, 0.324);
  cabin.add(wreath);

  const bowGeo = new THREE.SphereGeometry(0.012, 6, 6);
  const bow = new THREE.Mesh(bowGeo, ribbonMat);
  bow.position.set(-0.14, 0.245, 0.332);
  cabin.add(bow);

  // Whisper-subtle translucent resin porch light-leak beside door
  const porchHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xf09a3e,
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const porchHalo = new THREE.Sprite(porchHaloMat);
  porchHalo.position.set(-0.02, 0.34, 0.34);
  porchHalo.scale.set(0.11, 0.11, 1);
  cabin.add(porchHalo);

  // 8. Framed glowing mullioned windows with snow-dusted sills
  const winGeo = new THREE.PlaneGeometry(0.19, 0.18);
  const sillGeo = new THREE.BoxGeometry(0.23, 0.028, 0.06);
  const frontWin = new THREE.Mesh(winGeo, windowMat);
  frontWin.position.set(0.15, 0.34, 0.312);
  cabin.add(frontWin);

  const frontSill = new THREE.Mesh(sillGeo, snowMat);
  frontSill.position.set(0.15, 0.242, 0.325);
  cabin.add(frontSill);

  const sideWin = new THREE.Mesh(winGeo, windowMat);
  sideWin.rotation.y = Math.PI / 2;
  sideWin.position.set(0.382, 0.34, 0.02);
  cabin.add(sideWin);

  const sideSill = new THREE.Mesh(sillGeo, snowMat);
  sideSill.rotation.y = Math.PI / 2;
  sideSill.position.set(0.395, 0.242, 0.02);
  cabin.add(sideSill);

  const atticWinGeo = new THREE.CircleGeometry(0.068, 18);
  const atticWin = new THREE.Mesh(atticWinGeo, windowMat);
  atticWin.position.set(0, 0.67, 0.365);
  cabin.add(atticWin);

  disposables.push(
    foundGeo,
    bodyGeo,
    logLenXGeo,
    logLenZGeo,
    roofGeo,
    snowRoofGeo,
    icicleGeo,
    chimGeo,
    chimSnowGeo,
    puffGeo,
    doorGeo,
    wreathGeo,
    bowGeo,
    porchHaloMat,
    winGeo,
    sillGeo,
    atticWinGeo
  );
  return { cabin, cabinWindowMat: windowMat, cabinPorchHaloMat: porchHaloMat };
}

/**
 * Builds the miniature park bench (with snow dusting), snowman with coal eyes/twig arms,
 * and satin-ribboned Christmas gifts under the tree.
 */
function buildMiniatureProps(
  snowMat: THREE.MeshStandardMaterial,
  metalMaterial: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose: () => void }>
) {
  const props = new THREE.Group();

  // --- Wrought-iron & oak park bench with snow dusting ---
  const bench = new THREE.Group();
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x56321d, roughness: 0.8 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.45, metalness: 0.8 });
  const slatGeo = new THREE.BoxGeometry(0.46, 0.022, 0.055);
  const legGeo = new THREE.BoxGeometry(0.024, 0.16, 0.16);
  const benchSnowGeo = new THREE.BoxGeometry(0.42, 0.016, 0.042);
  disposables.push(slatMat, ironMat, slatGeo, legGeo, benchSnowGeo);

  for (let i = 0; i < 2; i++) {
    const seat = new THREE.Mesh(slatGeo, slatMat);
    seat.position.set(0, 0.13, -0.03 + i * 0.065);
    bench.add(seat);

    const back = new THREE.Mesh(slatGeo, slatMat);
    back.position.set(0, 0.21 + i * 0.06, -0.085);
    back.rotation.x = -0.18;
    bench.add(back);
  }
  const seatSnow = new THREE.Mesh(benchSnowGeo, snowMat);
  seatSnow.position.set(0.02, 0.148, 0.01);
  bench.add(seatSnow);

  const lLeg = new THREE.Mesh(legGeo, ironMat);
  lLeg.position.set(-0.19, 0.08, 0);
  const rLeg = new THREE.Mesh(legGeo, ironMat);
  rLeg.position.set(0.19, 0.08, 0);
  const backPostGeo = new THREE.BoxGeometry(0.022, 0.16, 0.022);
  const lBackPost = new THREE.Mesh(backPostGeo, ironMat);
  lBackPost.position.set(-0.19, 0.21, -0.075);
  lBackPost.rotation.x = -0.18;
  const rBackPost = new THREE.Mesh(backPostGeo, ironMat);
  rBackPost.position.set(0.19, 0.21, -0.075);
  rBackPost.rotation.x = -0.18;
  bench.add(lLeg, rLeg, lBackPost, rBackPost);
  disposables.push(backPostGeo);
  bench.position.set(0.58, 0.085, 0.42);
  bench.rotation.y = -0.68;
  props.add(bench);

  // --- Miniature 9-part Snowman with coal eyes, buttons & twig arms ---
  const snowman = new THREE.Group();
  const s1Geo = new THREE.SphereGeometry(0.112, 16, 12);
  const s2Geo = new THREE.SphereGeometry(0.08, 16, 12);
  const s3Geo = new THREE.SphereGeometry(0.056, 14, 12);
  const carrotGeo = new THREE.ConeGeometry(0.013, 0.062, 8);
  const hatBrimGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.012, 16);
  const hatTopGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.072, 16);
  const scarfGeo = new THREE.TorusGeometry(0.054, 0.015, 8, 16);
  const coalGeo = new THREE.SphereGeometry(0.008, 6, 6);
  const twigGeo = new THREE.CylinderGeometry(0.005, 0.007, 0.14, 6);

  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xe66820, roughness: 0.72 });
  const scarfRedMat = new THREE.MeshStandardMaterial({ color: 0x911a23, roughness: 0.92 });
  disposables.push(
    s1Geo,
    s2Geo,
    s3Geo,
    carrotGeo,
    hatBrimGeo,
    hatTopGeo,
    scarfGeo,
    coalGeo,
    twigGeo,
    carrotMat,
    scarfRedMat
  );

  const b1 = new THREE.Mesh(s1Geo, snowMat);
  b1.position.y = 0.095;
  b1.castShadow = true;
  b1.receiveShadow = true;
  const b2 = new THREE.Mesh(s2Geo, snowMat);
  b2.position.y = 0.242;
  b2.castShadow = true;
  b2.receiveShadow = true;
  const b3 = new THREE.Mesh(s3Geo, snowMat);
  b3.position.y = 0.352;
  b3.castShadow = true;
  b3.receiveShadow = true;
  const nose = new THREE.Mesh(carrotGeo, carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.352, 0.072);
  const brim = new THREE.Mesh(hatBrimGeo, ironMat);
  brim.position.y = 0.402;
  const hatTop = new THREE.Mesh(hatTopGeo, ironMat);
  hatTop.position.y = 0.44;
  const smScarf = new THREE.Mesh(scarfGeo, scarfRedMat);
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 0.308;

  [-0.018, 0.018].forEach((cx) => {
    const eye = new THREE.Mesh(coalGeo, ironMat);
    eye.position.set(cx, 0.365, 0.05);
    snowman.add(eye);
  });
  [0.22, 0.26].forEach((cy) => {
    const btn = new THREE.Mesh(coalGeo, ironMat);
    btn.position.set(0, cy, 0.078);
    snowman.add(btn);
  });
  [-1, 1].forEach((side) => {
    const twig = new THREE.Mesh(twigGeo, slatMat);
    twig.position.set(side * 0.105, 0.265, 0);
    twig.rotation.z = side * -1.05;
    snowman.add(twig);
  });

  snowman.add(b1, b2, b3, nose, brim, hatTop, smScarf);
  snowman.position.set(-0.74, 0.0, 0.42);
  snowman.rotation.y = 0.55;
  props.add(snowman);

  // --- 3 Ribbon-Wrapped Christmas Gifts under the tree ---
  const giftSpecs = [
    { x: -0.25, z: -0.05, sx: 0.17, sy: 0.14, sz: 0.17, color: 0x8f1a22, rot: 0.3 },
    { x: -0.05, z: -0.26, sx: 0.14, sy: 0.18, sz: 0.14, color: 0x19422b, rot: -0.2 },
    { x: -0.42, z: -0.22, sx: 0.13, sy: 0.11, sz: 0.16, color: 0xd4c09e, rot: 0.6 },
  ];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(unitBox);

  for (const g of giftSpecs) {
    const gift = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.52 });
    disposables.push(boxMat);
    const box = new THREE.Mesh(unitBox, boxMat);
    box.scale.set(g.sx, g.sy, g.sz);
    box.position.y = g.sy / 2;
    box.castShadow = true;
    gift.add(box);

    const r1 = new THREE.Mesh(unitBox, metalMaterial);
    r1.scale.set(g.sx + 0.008, g.sy + 0.008, 0.022);
    r1.position.y = g.sy / 2;
    const r2 = new THREE.Mesh(unitBox, metalMaterial);
    r2.scale.set(0.022, g.sy + 0.008, g.sz + 0.008);
    r2.position.y = g.sy / 2;
    gift.add(r1, r2);

    gift.position.set(g.x, 0.02, g.z);
    gift.rotation.y = g.rot;
    props.add(gift);
  }

  return props;
}

/**
 * Builds the photorealistic macro tabletop environment:
 * real photographic American walnut desk, heavyweight woven linen runner,
 * frosted cottage window looking out on Leica-bokeh snowy Christmas night lights + draped fairy lights,
 * subsurface-glowing beeswax candle in antique brass holder, layered 3D cotton parchment love letter,
 * plush velvet promise-ring box, and a realistic 150-needle Norway spruce bough + Fibonacci pinecone + rolled cinnamon quills.
 */
function buildDeskEnvironment(
  maxAnisotropy: number,
  metalMaterial: THREE.MeshStandardMaterial,
  envelopeTexture: THREE.CanvasTexture,
  photoFrameTexture: THREE.CanvasTexture,
  initialPhotoFrameStyle: 'polaroid' | 'brass',
  contactShadowTex: THREE.CanvasTexture,
  directionalShadowTex: THREE.CanvasTexture,
  glowTex: THREE.CanvasTexture,
  onTextureReady: (() => void) | undefined,
  disposables: Array<{ dispose: () => void }>
) {
  const envGroup = new THREE.Group();

  // 1. Broad Photographic American Black Walnut Desk Surface (y = 0)
  const deskAlbedo = loadPhotographicWalnutTexture(maxAnisotropy, 4.0, 2.8, onTextureReady);
  const deskMicro = createWoodMicroDetailMaps(maxAnisotropy, 4.0, 2.8, 17);
  const deskMat = new THREE.MeshStandardMaterial({
    map: deskAlbedo,
    bumpMap: deskMicro.bumpMap,
    bumpScale: 0.022,
    roughnessMap: deskMicro.roughnessMap,
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.05,
    envMapIntensity: 1.15,
  });
  const deskGeo = new THREE.PlaneGeometry(24, 16);
  const desk = new THREE.Mesh(deskGeo, deskMat);
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  envGroup.add(desk);
  disposables.push(deskAlbedo, deskMicro.bumpMap, deskMicro.roughnessMap, deskMat, deskGeo);

  // 2. Heavyweight Woven Belgian Linen Table Runner (offset y = 0.01 to avoid Z-fighting)
  const runnerMaps = createLinenRunnerMaps(maxAnisotropy);
  const runnerMat = new THREE.MeshStandardMaterial({
    map: runnerMaps.map,
    bumpMap: runnerMaps.bumpMap,
    bumpScale: 0.026,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });
  const runnerGeo = new THREE.BoxGeometry(16, 0.018, 4.1);
  const runner = new THREE.Mesh(runnerGeo, runnerMat);
  runner.position.set(0, 0.01, 0.15);
  runner.receiveShadow = true;
  envGroup.add(runner);
  disposables.push(runnerMaps.map, runnerMaps.bumpMap, runnerMat, runnerGeo);

  // 3-Layer Physical Contact AO & Soft Candle-Cast Shadow Rig under the Heavy Music Box Pedestal:
  // (a) Broad ambient ground occlusion skirt
  const globeAmbientShadow = addContactShadow(envGroup, contactShadowTex, 2.68, 0.05, 0.0205, 0.04, 0.60);
  // (b) Tight deep skirt contact crevice AO directly beneath the turned walnut base rim
  const globeCreviceShadow = addContactShadow(envGroup, contactShadowTex, 2.02, 0.0, 0.0212, 0.0, 0.94);
  // (c) Dynamic directional soft candle-cast shadow plume stretching smoothly toward +X/+Z
  const pedestalCandleDirShadow = addDirectionalSoftShadow(
    envGroup,
    directionalShadowTex,
    5.45,
    3.85,
    1.18,
    0.0218,
    0.16,
    -0.11,
    0.68
  );
  disposables.push(
    globeAmbientShadow.geo,
    globeAmbientShadow.mat,
    globeCreviceShadow.geo,
    globeCreviceShadow.mat,
    pedestalCandleDirShadow.geo,
    pedestalCandleDirShadow.mat
  );

  // 3. Architectural Dark-Walnut Winter Window looking onto Restrained 2-Stops-Darker Night Forest
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x050404, roughness: 0.94 });
  const frameWoodMat = new THREE.MeshStandardMaterial({
    map: deskAlbedo,
    bumpMap: deskMicro.bumpMap,
    bumpScale: 0.016,
    color: 0x33241c,
    roughness: 0.48,
    envMapIntensity: 0.95,
  });
  const photoBackdropTex = loadPhotographicWindowBackdrop(maxAnisotropy, onTextureReady);
  const glassBackdropMat = new THREE.MeshBasicMaterial({
    map: photoBackdropTex,
    color: 0x5c6a7a, // Exposed 2 stops darker than interior candlelight for authentic cinema dynamic range
    fog: false,
  });
  const frostTex = createWindowFrostTexture(maxAnisotropy);
  const frostMat = new THREE.MeshBasicMaterial({
    map: frostTex,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    fog: false,
  });
  disposables.push(wallMat, frameWoodMat, photoBackdropTex, glassBackdropMat, frostTex, frostMat);

  // Side room walls framing the window cleanly
  const sideWallGeo = new THREE.PlaneGeometry(8, 10);
  [-8.7, 8.7].forEach((wx) => {
    const sw = new THREE.Mesh(sideWallGeo, wallMat);
    sw.position.set(wx, 4.2, -4.42);
    envGroup.add(sw);
  });

  // Molded wooden window sill ledge
  const sillGeo = new THREE.BoxGeometry(14, 0.2, 0.78);
  const sill = new THREE.Mesh(sillGeo, frameWoodMat);
  sill.position.set(0, 0.1, -4.3);
  envGroup.add(sill);

  const postVGeo = new THREE.BoxGeometry(0.22, 7.6, 0.26);
  const postHGeo = new THREE.BoxGeometry(9.8, 0.22, 0.26);
  const mullionVGeo = new THREE.BoxGeometry(0.075, 7.4, 0.14);
  const mullionHGeo = new THREE.BoxGeometry(9.4, 0.075, 0.14);
  const paneGeo = new THREE.PlaneGeometry(11.6, 6.525); // True 16:9 aspect matching generated bokeh photo!

  const pane = new THREE.Mesh(paneGeo, glassBackdropMat);
  pane.position.set(0, 3.25, -4.62);
  pane.userData.excludeFromAO = true;
  envGroup.add(pane);

  const frostPane = new THREE.Mesh(paneGeo, frostMat);
  frostPane.position.set(0, 3.25, -4.52);
  frostPane.userData.excludeFromAO = true;
  envGroup.add(frostPane);

  [-4.75, 4.75].forEach((x) => {
    const p = new THREE.Mesh(postVGeo, frameWoodMat);
    p.position.set(x, 3.8, -4.44);
    envGroup.add(p);
  });
  [-1.6, 1.6].forEach((x) => {
    const m = new THREE.Mesh(mullionVGeo, frameWoodMat);
    m.position.set(x, 3.8, -4.46);
    envGroup.add(m);
  });
  [0.2, 2.75, 5.3, 7.5].forEach((y, i) => {
    const m = new THREE.Mesh(i === 0 || i === 3 ? postHGeo : mullionHGeo, frameWoodMat);
    m.position.set(0, y, -4.46);
    envGroup.add(m);
  });

  disposables.push(sideWallGeo, sillGeo, postVGeo, postHGeo, mullionVGeo, mullionHGeo, paneGeo);

  // 4. Physically Modeled Beeswax Pillar Candle (Deep Concave Crater + Liquid Wax Pool + 3D Beer-Lambert SSS + Volumetric 4-Zone Flame)
  const candleGroup = new THREE.Group();
  candleGroup.position.set(-2.78, 0.02, -0.32);

  const holderGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.54, 0),
      new THREE.Vector2(0.56, 0.055),
      new THREE.Vector2(0.38, 0.11),
      new THREE.Vector2(0.14, 0.18),
      new THREE.Vector2(0.105, 0.42),
      new THREE.Vector2(0.24, 0.48),
      new THREE.Vector2(0.36, 0.56),
      new THREE.Vector2(0.34, 0.62),
      new THREE.Vector2(0.26, 0.58),
      new THREE.Vector2(0, 0.56),
    ],
    56
  );
  holderGeo.computeTangents();
  const holder = new THREE.Mesh(holderGeo, metalMaterial);
  holder.castShadow = true;
  holder.receiveShadow = true;
  candleGroup.add(holder);

  const handleGeo = new THREE.TorusGeometry(0.16, 0.021, 10, 24);
  const handle = new THREE.Mesh(handleGeo, metalMaterial);
  handle.position.set(-0.56, 0.18, 0);
  handle.castShadow = true;
  handle.receiveShadow = true;
  candleGroup.add(handle);

  // Crisp crevice AO ring where the beeswax pillar seats into the brass bobeche cup
  const waxCupAO = addContactShadow(candleGroup, contactShadowTex, 0.295, 0, 0.566, 0, 0.66);
  disposables.push(waxCupAO.geo, waxCupAO.mat);

  // Flame luminous core world position (used by 3D Beer-Lambert SSS shader)
  const flameWorldPos = new THREE.Vector3(-2.77, 1.62, -0.314);
  const waxTextures = createBeeswaxTextures(maxAnisotropy);
  const candleWaxMat = createBeeswaxSSSMaterial(
    waxTextures.map,
    waxTextures.bumpMap,
    flameWorldPos,
    1.455
  );

  // Seamless one-piece sculpted pillar with organic rounded translucent lip & deep melted crater well
  const candleProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.56),
    new THREE.Vector2(0.242, 0.56),
    new THREE.Vector2(0.244, 0.72),
    new THREE.Vector2(0.238, 0.96),
    new THREE.Vector2(0.232, 1.18),
    new THREE.Vector2(0.228, 1.34),
    new THREE.Vector2(0.224, 1.41),
    new THREE.Vector2(0.214, 1.442), // Outer melted lip
    new THREE.Vector2(0.194, 1.448), // Thin translucent wax rim crest
    new THREE.Vector2(0.175, 1.434), // Inner crater slope
    new THREE.Vector2(0.155, 1.402),
    new THREE.Vector2(0.125, 1.372), // Deep melted crater floor
    new THREE.Vector2(0.0, 1.362),
  ];
  const waxGeo = new THREE.LatheGeometry(candleProfile, 44);
  // Sculpt natural uneven melted wax rim (higher on back-left, gently dipped overflow saddle on front-right)
  const waxPos = waxGeo.attributes.position;
  for (let i = 0; i < waxPos.count; i++) {
    const vx = waxPos.getX(i);
    const vy = waxPos.getY(i);
    const vz = waxPos.getZ(i);
    const r = Math.hypot(vx, vz);
    const ang = Math.atan2(vz, vx);
    if (vy > 1.24 && r > 0.14) {
      const topBlend = Math.min(1, (vy - 1.24) / 0.21);
      const meltWave =
        Math.sin(ang - 0.5) * 0.028 +
        Math.cos(ang * 2.0 + 0.9) * 0.013 +
        Math.sin(ang * 3.0 - 0.4) * 0.007;
      waxPos.setY(i, vy + meltWave * topBlend * topBlend);
    }
    // Very gentle hand-dipped organic radial irregularity
    const wobble = 1.0 + Math.sin(vy * 8.5 + ang * 2.0) * 0.006;
    waxPos.setX(i, vx * wobble);
    waxPos.setZ(i, vz * wobble);
  }
  waxGeo.computeVertexNormals();
  const wax = new THREE.Mesh(waxGeo, candleWaxMat);
  wax.castShadow = true;
  wax.receiveShadow = true;
  candleGroup.add(wax);

  // Mirror-smooth dark-amber molten liquid wax pool resting inside the concave crater (reflects the flame!)
  const liquidPoolMat = new THREE.MeshPhysicalMaterial({
    color: 0x3d1c06,
    emissive: 0x8f3406,
    emissiveIntensity: 0.34,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
  });
  const waxPoolGeo = new THREE.CircleGeometry(0.168, 32);
  const waxPool = new THREE.Mesh(waxPoolGeo, liquidPoolMat);
  waxPool.rotation.x = -Math.PI / 2;
  waxPool.position.y = 1.385;
  candleGroup.add(waxPool);

  // Organic tapered melted wax rivulets flowing naturally from the melted rim notches (sharing SSS wax shader!)
  const dripSpecs: Array<{ ang: number; len: number; r: number }> = [
    { ang: 0.22, len: 0.26, r: 0.015 },
    { ang: 0.56, len: 0.14, r: 0.012 },
    { ang: 1.46, len: 0.20, r: 0.0135 },
    { ang: -0.92, len: 0.11, r: 0.011 },
    { ang: 2.38, len: 0.16, r: 0.0125 },
  ];
  const dripGeos: THREE.BufferGeometry[] = [];
  for (const spec of dripSpecs) {
    const startY = 1.434 + Math.sin(spec.ang - 0.5) * 0.024;
    const cx = Math.cos(spec.ang) * 0.225;
    const cz = Math.sin(spec.ang) * 0.225;
    const wobbleAng = spec.ang + 0.045;
    const wx = Math.cos(wobbleAng) * 0.228;
    const wz = Math.sin(wobbleAng) * 0.228;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx * 0.95, startY, cz * 0.95),
      new THREE.Vector3(cx * 1.015, startY - spec.len * 0.34, cz * 1.015),
      new THREE.Vector3(wx, startY - spec.len * 0.72, wz),
      new THREE.Vector3(cx * 1.015, startY - spec.len, cz * 1.015),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 14, spec.r, 9, false);
    const beadGeo = new THREE.SphereGeometry(spec.r * 1.26, 10, 8);
    const tubeMesh = new THREE.Mesh(tubeGeo, candleWaxMat);
    const beadMesh = new THREE.Mesh(beadGeo, candleWaxMat);
    beadMesh.scale.set(0.95, 1.42, 0.95);
    beadMesh.position.set(cx * 1.015, startY - spec.len, cz * 1.015);
    candleGroup.add(tubeMesh, beadMesh);
    dripGeos.push(tubeGeo, beadGeo);
  }

  // Self-trimming braided charred cotton wick curving gently into the oxygen-rich outer edge + glowing red carbon ember
  const wickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 1.38, 0.0),
    new THREE.Vector3(0.002, 1.43, 0.001),
    new THREE.Vector3(0.009, 1.472, 0.004),
    new THREE.Vector3(0.020, 1.502, 0.008),
  ]);
  const wickGeo = new THREE.TubeGeometry(wickCurve, 14, 0.0062, 8, false);
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 0.96 });
  const wick = new THREE.Mesh(wickGeo, wickMat);
  wick.renderOrder = 10;
  candleGroup.add(wick);

  const emberGeo = new THREE.SphereGeometry(0.0088, 8, 8);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff480a });
  const ember = new THREE.Mesh(emberGeo, emberMat);
  ember.scale.set(1.15, 0.88, 1.15);
  ember.position.set(0.020, 1.502, 0.008);
  ember.renderOrder = 11;
  candleGroup.add(ember);

  // Volumetric 4-Zone Combustion Candle Flame (dark vapor core + sapphire blue base cup + Planck blackbody soot belly)
  const candleFlame = new THREE.Group();
  candleFlame.position.set(0.008, 1.428, 0.003);

  const flameProfile: THREE.Vector2[] = [];
  const profileSteps = 32;
  for (let i = 0; i <= profileSteps; i++) {
    const t = i / profileSteps; // 0 = base cup below wick tip, 1 = slender tapered tip
    const y = t * 0.39;
    // Graceful authentic candle flame profile: rounded blue cup base, full almond belly around t=0.28, slender soft taper
    const r =
      t === 0 || t === 1
        ? 0.0005
        : 0.064 * Math.pow(Math.sin(Math.pow(t, 0.60) * Math.PI), 1.12) * (1.0 - t * 0.36);
    flameProfile.push(new THREE.Vector2(r, y));
  }
  const flameGeo = new THREE.LatheGeometry(flameProfile, 36);
  const candleFlameMat = createPhysicalCandleFlameMaterial();
  const flameMesh = new THREE.Mesh(flameGeo, candleFlameMat);
  flameMesh.renderOrder = 12;
  flameMesh.userData.excludeFromAO = true;
  candleFlame.add(flameMesh);

  candleGroup.add(candleFlame);

  // Tight physical optical halation strictly around the luminous incandescent soot core (zero bright fog cloud)
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff7e22,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const candleHalo = new THREE.Sprite(haloMat);
  candleHalo.scale.set(0.42, 0.56, 1);
  candleHalo.position.set(0.01, 1.61, 0.004);
  candleHalo.renderOrder = 13;
  candleHalo.userData.excludeFromAO = true;
  candleGroup.add(candleHalo);

  // Invisible interactive hitbox so users can gently brush/fan the candle flame with a click
  const candleHitGeo = new THREE.CylinderGeometry(0.42, 0.48, 1.92, 10);
  const candleHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const candleHit = new THREE.Mesh(candleHitGeo, candleHitMat);
  candleHit.position.set(0, 0.96, 0);
  candleHit.userData = { action: 'candle', label: '轻拂烛火' };
  candleHit.userData.excludeFromAO = true;
  candleGroup.add(candleHit);

  envGroup.add(candleGroup);
  // Dual-layer physical candleholder shadows:
  // (a) Broader feathered pillar self-shadow umbra cast downward onto the linen runner
  const candleBaseUmbraShadow = addContactShadow(envGroup, contactShadowTex, 1.24, -2.78, 0.022, -0.32, 0.56);
  // (b) Tight dark contact crevice AO ring hugging the antique brass saucer rim
  const candleShadow = addContactShadow(envGroup, contactShadowTex, 0.66, -2.78, 0.023, -0.32, 0.90);
  disposables.push(
    holderGeo,
    handleGeo,
    waxTextures.map,
    waxTextures.bumpMap,
    candleWaxMat,
    liquidPoolMat,
    waxGeo,
    waxPoolGeo,
    ...dripGeos,
    wickGeo,
    wickMat,
    emberGeo,
    emberMat,
    flameGeo,
    candleFlameMat,
    haloMat,
    candleHitGeo,
    candleHitMat,
    candleBaseUmbraShadow.geo,
    candleBaseUmbraShadow.mat,
    candleShadow.geo,
    candleShadow.mat
  );

  // 5. Layered 3D Wax-Sealed Cotton Parchment Love Letter Envelope (Right foreground)
  const envAnchor = new THREE.Group();
  envAnchor.position.set(2.58, 0.024, 0.84);
  envAnchor.rotation.y = -0.34;

  const envPaperGeo = new THREE.BoxGeometry(1.52, 0.024, 1.02);
  const envPaperMat = new THREE.MeshStandardMaterial({
    map: envelopeTexture,
    color: 0xd6cab6,
    roughness: 0.9,
    metalness: 0.0,
  });
  const envelopeMesh = new THREE.Mesh(envPaperGeo, envPaperMat);
  envelopeMesh.position.y = 0.012;
  envelopeMesh.castShadow = true;
  envelopeMesh.receiveShadow = true;
  envelopeMesh.userData.action = 'letter';
  envelopeMesh.userData.label = '拆阅圣诞情书';
  envAnchor.add(envelopeMesh);

  // Physical raised 3D folded top envelope flap for genuine layered paper shadow
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.755, 0.505);
  flapShape.lineTo(0.755, 0.505);
  flapShape.lineTo(0.0, -0.06);
  flapShape.closePath();
  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  flapGeo.rotateX(Math.PI / 2);
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xc2b298,
    roughness: 0.92,
  });
  const flap = new THREE.Mesh(flapGeo, flapMat);
  flap.position.set(0, 0.031, 0);
  flap.userData.action = 'letter';
  flap.userData.label = '拆阅圣诞情书';
  envAnchor.add(flap);

  // Glossy molten crimson wax seal with organic edge + specular lacquer sheen
  const waxSealMat = new THREE.MeshStandardMaterial({
    color: 0x7a0d16,
    roughness: 0.14,
    metalness: 0.1,
    envMapIntensity: 1.75,
  });
  const sealGeo = new THREE.CylinderGeometry(0.145, 0.168, 0.024, 24);
  const sealPos = sealGeo.attributes.position;
  for (let i = 0; i < sealPos.count; i++) {
    const sx = sealPos.getX(i);
    const sz = sealPos.getZ(i);
    const ang = Math.atan2(sz, sx);
    const organic = 1 + Math.sin(ang * 5) * 0.06 + Math.cos(ang * 3 + 1.1) * 0.05;
    sealPos.setX(i, sx * organic);
    sealPos.setZ(i, sz * organic);
  }
  sealGeo.computeVertexNormals();
  const seal = new THREE.Mesh(sealGeo, waxSealMat);
  seal.position.set(0, 0.038, 0.04);
  seal.userData.action = 'letter';
  seal.userData.label = '拆阅圣诞情书';
  envAnchor.add(seal);

  const sealRimGeo = new THREE.TorusGeometry(0.108, 0.018, 10, 24);
  const sealRim = new THREE.Mesh(sealRimGeo, waxSealMat);
  sealRim.rotation.x = Math.PI / 2;
  sealRim.position.set(0, 0.052, 0.04);
  envAnchor.add(sealRim);

  // Graceful trailing burgundy silk ribbon resting beside the wax-sealed love letter
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.014, 0.56),
    new THREE.Vector3(-0.18, 0.012, 0.68),
    new THREE.Vector3(0.32, 0.016, 0.58),
    new THREE.Vector3(0.74, 0.012, 0.72),
  ]);
  const silkRibbonGeo = new THREE.TubeGeometry(ribbonCurve, 28, 0.018, 8, false);
  silkRibbonGeo.scale(1, 0.25, 1);
  const silkRibbonMat = new THREE.MeshStandardMaterial({
    color: 0x6e0e18,
    roughness: 0.34,
    metalness: 0.08,
    envMapIntensity: 1.45,
  });
  const silkRibbon = new THREE.Mesh(silkRibbonGeo, silkRibbonMat);
  envAnchor.add(silkRibbon);

  envGroup.add(envAnchor);
  // Tight contact crevice AO beneath the cotton parchment envelope + subtle directional soft candle shadow
  const envShadow = addContactShadow(envGroup, contactShadowTex, 1.06, 2.58, 0.0222, 0.84, 0.66);
  const envDirShadow = addDirectionalSoftShadow(
    envGroup,
    directionalShadowTex,
    2.2,
    1.55,
    2.82,
    0.0216,
    0.94,
    -0.22,
    0.34
  );
  disposables.push(
    envPaperGeo,
    envPaperMat,
    flapGeo,
    flapMat,
    waxSealMat,
    sealGeo,
    sealRimGeo,
    silkRibbonGeo,
    silkRibbonMat,
    envShadow.geo,
    envShadow.mat,
    envDirShadow.geo,
    envDirShadow.mat
  );

  // 6. Plush Beveled Velvet Keepsake Ring Box with Solitaire Promise Ring (Right mid)
  const ringBoxAnchor = new THREE.Group();
  ringBoxAnchor.position.set(2.54, 0.022, -0.76);
  ringBoxAnchor.rotation.y = -0.52;

  const velvetBump = createVelvetBumpTexture(maxAnisotropy);
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x4d0912,
    bumpMap: velvetBump,
    bumpScale: 0.015,
    roughness: 0.9,
    metalness: 0.03,
    envMapIntensity: 0.9,
  });
  const satinMat = new THREE.MeshStandardMaterial({
    color: 0xebe0cc,
    roughness: 0.44,
    metalness: 0.06,
    envMapIntensity: 1.25,
  });
  const slotMat = new THREE.MeshStandardMaterial({
    color: 0x160306,
    roughness: 0.96,
  });
  const diamondMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uEnvTint: { value: new THREE.Color(0xd8ecff) },
      uWarmTint: { value: new THREE.Color(0xffe0b2) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uEnvTint;
      uniform vec3 uWarmTint;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      // High-contrast studio environment sampler for razor-sharp diamond facets (IOR 2.418)
      float sampleStudioSpec(vec3 dir) {
        float l1 = pow(max(dot(dir, normalize(vec3(-0.55, 0.78, 0.42))), 0.0), 42.0) * 2.2;
        float l2 = pow(max(dot(dir, normalize(vec3( 0.68, 0.62, 0.38))), 0.0), 36.0) * 1.9;
        float l3 = pow(max(dot(dir, normalize(vec3( 0.12, 0.92, -0.35))), 0.0), 28.0) * 1.6;
        float l4 = pow(max(dot(dir, normalize(vec3(-0.75, 0.15, 0.65))), 0.0), 60.0) * 2.4;
        // Sharp internal dark/bright contrast bands (the secret to real diamond sparkle!)
        float facetGrid = smoothstep(0.58, 0.96, abs(sin(dir.x * 7.5 + dir.z * 5.2) * cos(dir.y * 8.4 - dir.x * 4.1)));
        return l1 + l2 + l3 + l4 + facetGrid * 0.95;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // Diamond Schlick Fresnel (IOR = 2.418 => F0 = 0.172)
        float fresnel = 0.172 + 0.828 * pow(1.0 - ndv, 4.2);

        // External mirror reflection off flat cut facet
        vec3 R = reflect(-V, N);
        float extSpec = sampleStudioSpec(R);

        // Chromatic RGB internal total-reflection dispersion (diamond fire!)
        vec3 refrR = refract(-V, N, 1.0 / 2.405);
        vec3 refrG = refract(-V, N, 1.0 / 2.418);
        vec3 refrB = refract(-V, N, 1.0 / 2.442);
        // Simulate pavilion internal bounce back toward crown
        vec3 bounceR = reflect(refrR, normalize(-vLocalPos + vec3(0.0, 0.35, 0.0)));
        vec3 bounceG = reflect(refrG, normalize(-vLocalPos + vec3(0.0, 0.35, 0.0)));
        vec3 bounceB = reflect(refrB, normalize(-vLocalPos + vec3(0.0, 0.35, 0.0)));

        vec3 fire = vec3(
          sampleStudioSpec(bounceR),
          sampleStudioSpec(bounceG),
          sampleStudioSpec(bounceB)
        );
        // Enhance prismatic spectral fire separation on angled facets
        float dispMask = pow(1.0 - ndv, 1.35);
        vec3 spectralFire = vec3(
          fire.r * (1.0 + dispMask * 0.45),
          fire.g * 0.98,
          fire.b * (1.0 + dispMask * 0.65)
        );

        // Deep transparent crystal dark-core contrast + crisp white/ice external gleam + rainbow fire
        vec3 darkCrystal = vec3(0.05, 0.07, 0.11);
        vec3 col = mix(darkCrystal, uEnvTint * 0.45 + spectralFire * 0.92, 0.78)
                 + mix(uWarmTint, vec3(1.0), 0.72) * extSpec * (0.45 + 0.85 * fresnel);

        // Transparent crystal look (0.76 in deep center, 0.98 on bright grazing facets)
        float alpha = clamp(0.76 + fresnel * 0.24 + clamp(extSpec * 0.22, 0.0, 0.22), 0.74, 0.99);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const diamondGlintMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(velvetBump, velvetMat, satinMat, slotMat, diamondMat, diamondGlintMat);

  const boxBottomGeo = createBeveledBoxGeo(0.76, 0.27, 0.76, 0.06, 0.026);
  const boxBottom = new THREE.Mesh(boxBottomGeo, velvetMat);
  boxBottom.position.y = 0.135;
  boxBottom.castShadow = true;
  boxBottom.receiveShadow = true;
  ringBoxAnchor.add(boxBottom);

  const claspGeo = new THREE.BoxGeometry(0.14, 0.052, 0.034);
  const clasp = new THREE.Mesh(claspGeo, metalMaterial);
  clasp.position.set(0, 0.255, 0.386);
  ringBoxAnchor.add(clasp);

  const cushionGeo = createBeveledBoxGeo(0.66, 0.044, 0.66, 0.04, 0.012);
  const cushion = new THREE.Mesh(cushionGeo, satinMat);
  cushion.position.y = 0.272;
  ringBoxAnchor.add(cushion);

  const slotGeo = new THREE.BoxGeometry(0.42, 0.006, 0.034);
  const ringSlot = new THREE.Mesh(slotGeo, slotMat);
  ringSlot.position.set(0, 0.295, 0.02);
  ringBoxAnchor.add(ringSlot);

  // Articulated Cinema-Grade Solitaire Promise Ring:
  // Smooth 18K gold band + 6 sculpted Tiffany claw prongs + true 57-facet Round Brilliant-Cut Diamond + pave side stones
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 0.22, 0.02);
  ringGroup.scale.setScalar(0.8);

  const bandGeo = new THREE.TorusGeometry(0.132, 0.019, 32, 84);
  const band = new THREE.Mesh(bandGeo, metalMaterial);
  ringGroup.add(band);

  // Sculpted platinum/gold gallery ring & 6 tapered Tiffany cathedral prongs cradling the diamond
  const crownGeo = new THREE.TorusGeometry(0.036, 0.0065, 14, 32);
  const crown = new THREE.Mesh(crownGeo, metalMaterial);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 0.156;
  ringGroup.add(crown);

  const prongGeo = new THREE.CylinderGeometry(0.0042, 0.0062, 0.068, 10);
  const prongTipGeo = new THREE.SphereGeometry(0.0056, 10, 10);
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2 + Math.PI / 6;
    const prongPivot = new THREE.Group();
    prongPivot.position.set(Math.cos(a) * 0.038, 0.152, Math.sin(a) * 0.038);
    prongPivot.rotation.y = -a;
    prongPivot.rotation.z = -0.34;
    const prongMesh = new THREE.Mesh(prongGeo, metalMaterial);
    prongMesh.position.y = 0.032;
    const tipMesh = new THREE.Mesh(prongTipGeo, metalMaterial);
    tipMesh.position.set(-0.003, 0.066, 0);
    prongPivot.add(prongMesh, tipMesh);
    ringGroup.add(prongPivot);
  }
  disposables.push(prongGeo, prongTipGeo);

  // True Mathematical 57-Facet Round Brilliant-Cut Diamond Geometry (non-indexed flat facets!)
  const createBrilliantCutDiamondGeo = (radius: number) => {
    const verts: number[] = [];
    const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
      verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    const R = radius;
    const tableR = R * 0.56;
    const tableY = R * 0.34;
    const starR = R * 0.79;
    const starY = R * 0.18;
    const girdleTopY = R * 0.025;
    const girdleBotY = -R * 0.025;
    const culet: [number, number, number] = [0, -R * 0.78, 0];
    const tableCenter: [number, number, number] = [0, tableY, 0];

    const tableRing: Array<[number, number, number]> = [];
    const starRing: Array<[number, number, number]> = [];
    const gTop: Array<[number, number, number]> = [];
    const gBot: Array<[number, number, number]> = [];

    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const aHalf = ((i + 0.5) / 8) * Math.PI * 2;
      tableRing.push([Math.cos(a0) * tableR, tableY, Math.sin(a0) * tableR]);
      starRing.push([Math.cos(aHalf) * starR, starY, Math.sin(aHalf) * starR]);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      gTop.push([Math.cos(a) * R, girdleTopY, Math.sin(a) * R]);
      gBot.push([Math.cos(a) * R, girdleBotY, Math.sin(a) * R]);
    }

    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const g0 = i * 2;
      const g1 = (i * 2 + 1) % 16;
      const g2 = (i * 2 + 2) % 16;

      // 1. Flat Octagonal Table (8 triangles)
      pushTri(tableCenter, tableRing[next], tableRing[i]);
      // 2. Star Facets (table edge -> star vertex)
      pushTri(tableRing[i], tableRing[next], starRing[i]);
      // 3. Bezel (Kite) Facets (split into 2 crisp coplanar triangles)
      const prevStar = starRing[(i + 7) % 8];
      pushTri(tableRing[i], starRing[i], gTop[g0]);
      pushTri(tableRing[i], gTop[g0], prevStar);
      // 4. Upper Girdle Facets (16 crisp triangles)
      pushTri(starRing[i], gTop[g1], gTop[g0]);
      pushTri(starRing[i], gTop[g2], gTop[g1]);
    }
    // 5. Crisp 16-sided Girdle Band + Lower Pavilion Facets converging to sharp Culet
    for (let i = 0; i < 16; i++) {
      const next = (i + 1) % 16;
      pushTri(gTop[i], gTop[next], gBot[next]);
      pushTri(gTop[i], gBot[next], gBot[i]);
      // Pavilion main facets to culet
      pushTri(gBot[i], gBot[next], culet);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  };

  const gemGeo = createBrilliantCutDiamondGeo(0.068);
  const gem = new THREE.Mesh(gemGeo, diamondMat);
  gem.position.y = 0.204;
  gem.renderOrder = 8;
  ringGroup.add(gem);

  // Subtle pave micro-diamonds inlaid along left & right shoulders of the gold band
  const meleeGeo = createBrilliantCutDiamondGeo(0.0115);
  for (const side of [-1, 1]) {
    for (let k = 1; k <= 3; k++) {
      const ang = Math.PI / 2 + side * (0.28 + k * 0.16);
      const melee = new THREE.Mesh(meleeGeo, diamondMat);
      melee.position.set(Math.cos(ang) * 0.146, Math.sin(ang) * 0.146, 0);
      melee.rotation.z = ang - Math.PI / 2;
      ringGroup.add(melee);
    }
  }
  disposables.push(meleeGeo);

  const diamondGlint = new THREE.Sprite(diamondGlintMat);
  diamondGlint.position.set(0.014, 0.236, 0.022);
  diamondGlint.scale.set(0.095, 0.095, 1);
  ringGroup.add(diamondGlint);

  ringBoxAnchor.add(ringGroup);

  // Hinged Beveled Velvet Lid Pivot (zero coplanar faces: satin [-0.006..0], trim [0..0.024], lid [0.024..0.244])
  const ringBoxLidPivot = new THREE.Group();
  ringBoxLidPivot.position.set(0, 0.304, -0.38);

  const lidTrimGeo = createBeveledBoxGeo(0.77, 0.024, 0.77, 0.055, 0.008);
  const lidTrim = new THREE.Mesh(lidTrimGeo, metalMaterial);
  lidTrim.position.set(0, 0.012, 0.38);
  ringBoxLidPivot.add(lidTrim);

  const lidGeo = createBeveledBoxGeo(0.76, 0.22, 0.76, 0.06, 0.026);
  const lid = new THREE.Mesh(lidGeo, velvetMat);
  lid.position.set(0, 0.134, 0.38);
  lid.castShadow = true;
  ringBoxLidPivot.add(lid);

  const lidSatinGeo = new THREE.BoxGeometry(0.64, 0.006, 0.64);
  const lidSatin = new THREE.Mesh(lidSatinGeo, satinMat);
  lidSatin.position.set(0, -0.003, 0.38);
  ringBoxLidPivot.add(lidSatin);

  ringBoxAnchor.add(ringBoxLidPivot);

  const ringHitGeo = new THREE.BoxGeometry(0.92, 0.75, 0.92);
  const ringHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const ringHit = new THREE.Mesh(ringHitGeo, ringHitMat);
  ringHit.position.y = 0.34;
  ringHit.userData.action = 'ringbox';
  ringHit.userData.label = '打开丝绒戒指盒';
  ringBoxAnchor.add(ringHit);

  envGroup.add(ringBoxAnchor);
  // Crisp velvet ring-box contact crevice AO + soft directional candle shadow extending to +X
  const ringShadow = addContactShadow(envGroup, contactShadowTex, 0.66, 2.54, 0.0224, -0.76, 0.84);
  const ringDirShadow = addDirectionalSoftShadow(
    envGroup,
    directionalShadowTex,
    1.95,
    1.32,
    2.96,
    0.0216,
    -0.84,
    0.08,
    0.56
  );
  disposables.push(
    boxBottomGeo,
    claspGeo,
    cushionGeo,
    slotGeo,
    bandGeo,
    crownGeo,
    gemGeo,
    lidGeo,
    lidTrimGeo,
    lidSatinGeo,
    ringHitGeo,
    ringHitMat,
    ringShadow.geo,
    ringShadow.mat,
    ringDirShadow.geo,
    ringDirShadow.mat
  );

  // 7. Photorealistic Evergreen Norway Spruce Bough (150 instanced needles),
  //    3D Fibonacci-Spiral Pinecone, Glossy Holly Berries & Twine-Bound Rolled Cinnamon Quills!
  const sprigGroup = new THREE.Group();
  sprigGroup.position.set(-2.22, 0.024, 1.26);
  sprigGroup.rotation.y = 0.48;

  const barkMat = new THREE.MeshStandardMaterial({
    map: deskAlbedo,
    bumpMap: deskMicro.bumpMap,
    bumpScale: 0.025,
    color: 0x9c6642,
    roughness: 0.88,
  });
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.02,
  });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xa6101a,
    roughness: 0.14,
    metalness: 0.08,
    envMapIntensity: 1.4,
  });
  const twineMat = new THREE.MeshStandardMaterial({ color: 0xb89a70, roughness: 0.95 });

  // Curving woody spruce branch + 2 side shoots
  const branchCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.68, 0.03, 0.06),
      new THREE.Vector3(-0.18, 0.045, 0.0),
      new THREE.Vector3(0.32, 0.055, -0.05),
      new THREE.Vector3(0.72, 0.04, -0.10),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.042, 0.0),
      new THREE.Vector3(0.08, 0.058, 0.18),
      new THREE.Vector3(0.36, 0.045, 0.30),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.048, -0.02),
      new THREE.Vector3(0.18, 0.06, -0.22),
      new THREE.Vector3(0.42, 0.048, -0.34),
    ]),
  ];

  const branchGeos: THREE.TubeGeometry[] = [];
  branchCurves.forEach((curve, idx) => {
    const geo = new THREE.TubeGeometry(curve, 14, idx === 0 ? 0.018 : 0.012, 6, false);
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.castShadow = true;
    sprigGroup.add(mesh);
    branchGeos.push(geo);
  });

  // 150 fine slender instanced evergreen spruce needles radiating densely along the 3 shoots
  const singleNeedleGeo = new THREE.ConeGeometry(0.009, 0.165, 5);
  singleNeedleGeo.translate(0, 0.08, 0);
  const needleCount = 150;
  const needlesMesh = new THREE.InstancedMesh(singleNeedleGeo, needleMat, needleCount);
  const dummy = new THREE.Object3D();
  const needleColors = [
    new THREE.Color(0x163b24),
    new THREE.Color(0x1f4d30),
    new THREE.Color(0x112d1b),
    new THREE.Color(0x285a3a),
    new THREE.Color(0x3a664a), // Subtle frosted sage needle tips
  ];
  for (let i = 0; i < needleCount; i++) {
    const branchIdx = i < 84 ? 0 : i < 118 ? 1 : 2;
    const localT =
      branchIdx === 0 ? (i + 1) / 86 : branchIdx === 1 ? (i - 83) / 36 : (i - 117) / 34;
    const pt = branchCurves[branchIdx].getPoint(Math.min(0.98, Math.max(0.06, localT)));
    const side = i % 2 === 0 ? 1 : -1;
    const spread = 0.45 + ((i * 19) % 10) * 0.07;

    dummy.position.copy(pt);
    dummy.rotation.set(
      side * (0.95 + ((i * 7) % 5) * 0.12),
      ((i * 23) % 10) * 0.08,
      -0.85 - spread * 0.35
    );
    const sc = 0.78 + ((i * 13) % 8) * 0.07;
    dummy.scale.set(sc, sc * (1 - localT * 0.25), sc);
    dummy.updateMatrix();
    needlesMesh.setMatrixAt(i, dummy.matrix);
    needlesMesh.setColorAt(i, needleColors[i % needleColors.length]);
  }
  needlesMesh.instanceMatrix.needsUpdate = true;
  if (needlesMesh.instanceColor) needlesMesh.instanceColor.needsUpdate = true;
  needlesMesh.computeBoundingSphere();
  sprigGroup.add(needlesMesh);

  // 3D Sculpted Pinecone (34 overlapping woody scales in golden-angle phyllotaxis!)
  const pineconeGroup = new THREE.Group();
  pineconeGroup.position.set(0.32, 0.11, 0.18);
  pineconeGroup.rotation.set(0.18, 0.55, 1.38);

  const scaleGeo = new THREE.ConeGeometry(0.036, 0.09, 5);
  scaleGeo.scale(1.2, 1.0, 0.42);
  const scaleCount = 34;
  const coneScales = new THREE.InstancedMesh(scaleGeo, barkMat, scaleCount);
  for (let i = 0; i < scaleCount; i++) {
    const t = i / scaleCount;
    const y = (t - 0.5) * 0.30;
    const r = Math.sin(Math.pow(t, 0.85) * Math.PI) * 0.095 + 0.022;
    const ang = i * 2.399963;
    dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
    dummy.rotation.set(0, -ang + Math.PI / 2, 0);
    dummy.rotateX(0.95 - t * 0.45);
    const sc = 0.72 + Math.sin(t * Math.PI) * 0.45;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    coneScales.setMatrixAt(i, dummy.matrix);
  }
  coneScales.instanceMatrix.needsUpdate = true;
  coneScales.computeBoundingSphere();
  pineconeGroup.add(coneScales);
  sprigGroup.add(pineconeGroup);

  // 5 Glossy crimson winter holly berries clustered naturally among the pine needles
  const berryGeo = new THREE.SphereGeometry(0.038, 12, 10);
  [
    [0.02, 0.085, 0.04],
    [0.09, 0.075, -0.02],
    [-0.02, 0.072, -0.05],
    [0.05, 0.068, 0.09],
    [-0.08, 0.066, 0.02],
  ].forEach(([bx, by, bz]) => {
    const b = new THREE.Mesh(berryGeo, berryMat);
    b.position.set(bx, by, bz);
    sprigGroup.add(b);
  });

  // 2 Hollow Rolled Cinnamon Quills bound together with 3 rustic hemp twine wraps
  const cinOuterGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.78, 14, 1, true);
  const cinInnerGeo = new THREE.CylinderGeometry(0.032, 0.035, 0.79, 12, 1, true);
  const cinMat = new THREE.MeshStandardMaterial({
    map: deskAlbedo,
    bumpMap: deskMicro.bumpMap,
    bumpScale: 0.03,
    color: 0xa45b33,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const cinBundle = new THREE.Group();
  cinBundle.position.set(-0.26, 0.045, 0.34);
  cinBundle.rotation.y = 0.24;

  for (let i = 0; i < 2; i++) {
    const q = new THREE.Group();
    const outer = new THREE.Mesh(cinOuterGeo, cinMat);
    outer.rotation.z = Math.PI / 2;
    outer.castShadow = true;
    const inner = new THREE.Mesh(cinInnerGeo, cinMat);
    inner.rotation.z = Math.PI / 2;
    q.add(outer, inner);
    q.position.set(0, i * 0.02, i * 0.085);
    q.rotation.y = i * 0.08;
    cinBundle.add(q);
  }

  // Twine loops wrapping around the middle of the cinnamon bundle
  const twineLoopGeo = new THREE.TorusGeometry(0.072, 0.008, 6, 18);
  [-0.022, 0, 0.022].forEach((tx) => {
    const loop = new THREE.Mesh(twineLoopGeo, twineMat);
    loop.rotation.y = Math.PI / 2;
    loop.scale.set(1.32, 0.85, 1);
    loop.position.set(tx, 0.01, 0.042);
    cinBundle.add(loop);
  });
  sprigGroup.add(cinBundle);
  envGroup.add(sprigGroup);

  const sprigShadow = addContactShadow(envGroup, contactShadowTex, 0.92, -2.22, 0.0224, 1.32, 0.58);
  const sprigDirShadow = addDirectionalSoftShadow(
    envGroup,
    directionalShadowTex,
    2.1,
    1.2,
    -1.92,
    0.0215,
    1.56,
    -0.68,
    0.42
  );
  disposables.push(
    barkMat,
    needleMat,
    berryMat,
    twineMat,
    ...branchGeos,
    singleNeedleGeo,
    scaleGeo,
    berryGeo,
    cinOuterGeo,
    cinInnerGeo,
    cinMat,
    twineLoopGeo,
    sprigShadow.geo,
    sprigShadow.mat,
    sprigDirShadow.geo,
    sprigDirShadow.mat
  );

  // 8. Folded Kraft-Paper Candle-Heat Wish Vouchers Stack (tied with linen twine beside the candle)
  const wishDeckGroup = new THREE.Group();
  wishDeckGroup.position.set(-2.36, 0.024, 0.54);
  wishDeckGroup.rotation.y = 0.34;

  const kraftCardGeo = new THREE.BoxGeometry(0.68, 0.014, 0.44);
  const kraftCardMat = new THREE.MeshStandardMaterial({
    color: 0xb7966f,
    roughness: 0.90,
    metalness: 0.02,
  });
  const kraftCardDarkMat = new THREE.MeshStandardMaterial({
    color: 0xa2805b,
    roughness: 0.92,
    metalness: 0.02,
  });
  const deckOffsets: Array<{ y: number; rotY: number; dx: number; dz: number; dark: boolean }> = [
    { y: 0.008, rotY: -0.09, dx: -0.02, dz: 0.01, dark: true },
    { y: 0.023, rotY: 0.06, dx: 0.015, dz: -0.012, dark: false },
    { y: 0.038, rotY: -0.04, dx: -0.008, dz: 0.006, dark: true },
    { y: 0.053, rotY: 0.03, dx: 0.004, dz: 0.0, dark: false },
  ];
  deckOffsets.forEach((c) => {
    const card = new THREE.Mesh(kraftCardGeo, c.dark ? kraftCardDarkMat : kraftCardMat);
    card.position.set(c.dx, c.y, c.dz);
    card.rotation.y = c.rotY;
    card.castShadow = true;
    card.receiveShadow = true;
    wishDeckGroup.add(card);
  });

  // Natural linen twine wrap around the folded voucher stack
  const wishTwineGeo = new THREE.TorusGeometry(0.24, 0.0075, 8, 24);
  const wishTwine = new THREE.Mesh(wishTwineGeo, twineMat);
  wishTwine.scale.set(0.18, 1.0, 0.28);
  wishTwine.rotation.x = Math.PI / 2;
  wishTwine.rotation.z = 0.04;
  wishTwine.position.set(0.0, 0.032, 0.0);
  wishDeckGroup.add(wishTwine);

  // Tiny crimson-wax dot on the top voucher
  const wishWaxGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.012, 16);
  const wishWaxMat = new THREE.MeshPhysicalMaterial({
    color: 0x7e141d,
    roughness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
  });
  const wishWax = new THREE.Mesh(wishWaxGeo, wishWaxMat);
  wishWax.position.set(0.0, 0.064, 0.0);
  wishDeckGroup.add(wishWax);

  // Invisible interactive hitbox for clicking the wish card deck
  const wishHitGeo = new THREE.BoxGeometry(0.86, 0.24, 0.62);
  const wishHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const wishHit = new THREE.Mesh(wishHitGeo, wishHitMat);
  wishHit.position.set(0, 0.10, 0);
  wishHit.userData = { action: 'wishes', label: '抽一张烛火心愿签' };
  wishHit.userData.excludeFromAO = true;
  wishDeckGroup.add(wishHit);

  envGroup.add(wishDeckGroup);
  const wishDeckShadow = addContactShadow(envGroup, contactShadowTex, 0.56, -2.36, 0.022, 0.54, 0.66);
  disposables.push(
    kraftCardGeo,
    kraftCardMat,
    kraftCardDarkMat,
    wishTwineGeo,
    wishWaxGeo,
    wishWaxMat,
    wishHitGeo,
    wishHitMat,
    wishDeckShadow.geo,
    wishDeckShadow.mat
  );

  // 9. Handcrafted Tabletop Keepsake Photo Frame (Polaroid in Brass Clip OR Mitered Brass Easel Frame)
  // Positioned gracefully on the right side opposite the candle so both styles frame the snow globe cleanly
  const photoFrameAnchor = new THREE.Group();
  photoFrameAnchor.position.set(3.16, 0.022, -0.06);
  photoFrameAnchor.rotation.y = -0.44;

  const photoFramePrintMat = new THREE.MeshStandardMaterial({
    map: photoFrameTexture,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });
  const cardBackMat = new THREE.MeshStandardMaterial({
    color: 0xcabca4,
    roughness: 0.9,
    metalness: 0.0,
  });
  const frameVelvetBackMat = new THREE.MeshStandardMaterial({
    color: 0x261513,
    roughness: 0.92,
    metalness: 0.02,
  });
  const frameGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });
  disposables.push(photoFramePrintMat, cardBackMat, frameVelvetBackMat, frameGlassMat);

  // --- Style A: Christmas Polaroid Instant Print held upright in an Antique Brass Clip Stand ---
  const photoFramePolaroidGroup = new THREE.Group();
  photoFramePolaroidGroup.visible = initialPhotoFrameStyle === 'polaroid';

  const clipBaseGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.20, 0),
      new THREE.Vector2(0.19, 0.024),
      new THREE.Vector2(0.14, 0.048),
      new THREE.Vector2(0.055, 0.072),
      new THREE.Vector2(0.026, 0.092),
      new THREE.Vector2(0, 0.092),
    ],
    24
  );
  const clipBase = new THREE.Mesh(clipBaseGeo, metalMaterial);
  clipBase.castShadow = true;
  clipBase.receiveShadow = true;
  photoFramePolaroidGroup.add(clipBase);

  const clipStemGeo = new THREE.CylinderGeometry(0.012, 0.015, 0.14, 10);
  const clipStem = new THREE.Mesh(clipStemGeo, metalMaterial);
  clipStem.position.set(0, 0.15, -0.02);
  photoFramePolaroidGroup.add(clipStem);

  const clipJawGeo = new THREE.BoxGeometry(0.11, 0.055, 0.046);
  const clipJaw = new THREE.Mesh(clipJawGeo, metalMaterial);
  clipJaw.position.set(0, 0.215, -0.015);
  photoFramePolaroidGroup.add(clipJaw);

  const polaroidCardPivot = new THREE.Group();
  polaroidCardPivot.position.set(0, 0.64, -0.015);
  polaroidCardPivot.rotation.x = -0.14;
  polaroidCardPivot.rotation.z = 0.025;

  const polaroidBodyGeo = new THREE.BoxGeometry(0.76, 0.92, 0.016);
  const polaroidBody = new THREE.Mesh(polaroidBodyGeo, cardBackMat);
  polaroidBody.castShadow = true;
  polaroidBody.receiveShadow = true;
  polaroidCardPivot.add(polaroidBody);

  const polaroidFaceGeo = new THREE.PlaneGeometry(0.752, 0.912);
  const polaroidFace = new THREE.Mesh(polaroidFaceGeo, photoFramePrintMat);
  polaroidFace.position.z = 0.009;
  polaroidCardPivot.add(polaroidFace);

  photoFramePolaroidGroup.add(polaroidCardPivot);
  photoFrameAnchor.add(photoFramePolaroidGroup);

  // --- Style B: Hand-Rubbed Walnut Wood Heirloom Portrait Frame with Recessed Gold Fillet (zero Z-fighting/flicker) ---
  const photoFrameBrassGroup = new THREE.Group();
  photoFrameBrassGroup.visible = initialPhotoFrameStyle === 'brass';

  const brassTilt = new THREE.Group();
  brassTilt.position.set(0, 0.555, 0);
  brassTilt.rotation.x = -0.20;

  const walnutFrameMat = new THREE.MeshStandardMaterial({
    color: 0x4a2c18,
    roughness: 0.46,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });
  const satinFilletMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa63,
    roughness: 0.34,
    metalness: 0.72,
    envMapIntensity: 0.85,
  });
  disposables.push(walnutFrameMat, satinFilletMat);

  const frameBackGeo = new THREE.BoxGeometry(0.80, 0.98, 0.030);
  const frameBack = new THREE.Mesh(frameBackGeo, frameVelvetBackMat);
  frameBack.castShadow = true;
  frameBack.receiveShadow = true;
  brassTilt.add(frameBack);

  // Non-overlapping flush walnut rails (left/right rails fit strictly BETWEEN top/bottom rails -> ZERO Z-fighting!)
  const railHGeo = new THREE.BoxGeometry(0.842, 0.058, 0.054);
  const railVGeo = new THREE.BoxGeometry(0.058, 0.906, 0.054);
  const topRail = new THREE.Mesh(railHGeo, walnutFrameMat);
  topRail.position.set(0, 0.482, 0.012);
  topRail.castShadow = true;
  topRail.receiveShadow = true;
  const botRail = new THREE.Mesh(railHGeo, walnutFrameMat);
  botRail.position.set(0, -0.482, 0.012);
  botRail.castShadow = true;
  botRail.receiveShadow = true;
  const leftRail = new THREE.Mesh(railVGeo, walnutFrameMat);
  leftRail.position.set(-0.392, 0, 0.012);
  leftRail.castShadow = true;
  leftRail.receiveShadow = true;
  const rightRail = new THREE.Mesh(railVGeo, walnutFrameMat);
  rightRail.position.set(0.392, 0, 0.012);
  rightRail.castShadow = true;
  rightRail.receiveShadow = true;
  brassTilt.add(topRail, botRail, leftRail, rightRail);

  // Delicate recessed satin-gold inner fillet border (non-overlapping, smooth matte-satin -> zero moire flicker)
  const filletHGeo = new THREE.BoxGeometry(0.726, 0.010, 0.012);
  const filletVGeo = new THREE.BoxGeometry(0.010, 0.886, 0.012);
  const fTop = new THREE.Mesh(filletHGeo, satinFilletMat);
  fTop.position.set(0, 0.448, 0.032);
  const fBot = new THREE.Mesh(filletHGeo, satinFilletMat);
  fBot.position.set(0, -0.448, 0.032);
  const fLeft = new THREE.Mesh(filletVGeo, satinFilletMat);
  fLeft.position.set(-0.358, 0, 0.032);
  const fRight = new THREE.Mesh(filletVGeo, satinFilletMat);
  fRight.position.set(0.358, 0, 0.032);
  brassTilt.add(fTop, fBot, fLeft, fRight);
  disposables.push(filletHGeo, filletVGeo);

  const brassPrintGeo = new THREE.PlaneGeometry(0.73, 0.90);
  const brassPrint = new THREE.Mesh(brassPrintGeo, photoFramePrintMat);
  brassPrint.position.set(0, 0, 0.02);
  brassTilt.add(brassPrint);

  const brassGlassGeo = new THREE.PlaneGeometry(0.73, 0.90);
  const brassGlass = new THREE.Mesh(brassGlassGeo, frameGlassMat);
  brassGlass.position.set(0, 0, 0.032);
  brassGlass.userData.excludeFromAO = true;
  brassTilt.add(brassGlass);

  // Rear hinged easel kickstand leg grounded to desk
  const easelLegGeo = new THREE.BoxGeometry(0.18, 0.76, 0.02);
  const easelLeg = new THREE.Mesh(easelLegGeo, frameVelvetBackMat);
  easelLeg.position.set(0, -0.165, -0.17);
  easelLeg.rotation.x = 0.42;
  easelLeg.castShadow = true;
  brassTilt.add(easelLeg);

  photoFrameBrassGroup.add(brassTilt);
  photoFrameAnchor.add(photoFrameBrassGroup);

  // Shared click hitbox for both Polaroid and Brass Frame styles
  const photoFrameHitGeo = new THREE.BoxGeometry(0.92, 1.18, 0.56);
  const photoFrameHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const photoFrameHit = new THREE.Mesh(photoFrameHitGeo, photoFrameHitMat);
  photoFrameHit.position.set(0, 0.58, 0);
  photoFrameHit.userData = {
    action: 'photoframe',
    label: '桌面相框与合照',
    excludeFromAO: true,
  };
  photoFrameAnchor.add(photoFrameHit);

  envGroup.add(photoFrameAnchor);
  const photoFrameShadow = addContactShadow(envGroup, contactShadowTex, 0.62, 3.16, 0.0224, -0.06, 0.74);
  const photoFrameDirShadow = addDirectionalSoftShadow(
    envGroup,
    directionalShadowTex,
    1.75,
    1.15,
    3.52,
    0.0216,
    -0.14,
    0.04,
    0.48
  );

  disposables.push(
    clipBaseGeo,
    clipStemGeo,
    clipJawGeo,
    polaroidBodyGeo,
    polaroidFaceGeo,
    frameBackGeo,
    railHGeo,
    railVGeo,
    brassPrintGeo,
    brassGlassGeo,
    easelLegGeo,
    photoFrameHitGeo,
    photoFrameHitMat,
    photoFrameShadow.geo,
    photoFrameShadow.mat,
    photoFrameDirShadow.geo,
    photoFrameDirShadow.mat
  );

  return {
    envGroup,
    envelopeMesh,
    ringBoxLidPivot,
    ringGroup,
    candleFlame,
    candleFlameMat,
    candleWaxMat,
    candleHalo,
    candleHit,
    wishHit,
    photoFramePolaroidGroup,
    photoFrameBrassGroup,
    photoFramePrintMat,
    photoFrameHit,
    windowBackdropMat: glassBackdropMat,
    defaultWindowBackdropTex: photoBackdropTex,
    pedestalCandleShadow: pedestalCandleDirShadow.mesh,
    candleBaseUmbra: candleBaseUmbraShadow.mesh,
    ringHit,
    seal,
  };
}

/**
 * Assembles the complete photorealistic hero snow globe, miniature diorama, and walnut desk scene.
 */
export function buildCompleteDiorama(
  scene: THREE.Scene,
  options: {
    finish: BaseFinish;
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    plaqueMaps: EngravedPlaqueMaps;
    envelopeTexture: THREE.CanvasTexture;
    photoFrameTexture: THREE.CanvasTexture;
    photoFrameStyle: 'polaroid' | 'brass';
    onTextureReady?: () => void;
  }
): SceneRefs {
  const disposables: Array<{ dispose: () => void }> = [];
  const palette = FINISH_PALETTES[options.finish];

  // Shared Photorealistic Optical PBR Materials
  const pedestalAlbedo = loadPhotographicWalnutTexture(
    options.maxAnisotropy,
    2.5,
    1.2,
    options.onTextureReady
  );
  const pedestalMicro = createWoodMicroDetailMaps(options.maxAnisotropy, 2.5, 1.2, 7);
  const pedestalCavityAO = createPedestalCavityAOMap();
  // Dual-layer hand-rubbed French-polish lacquered walnut (open-pore wood + silky satin clearcoat + lathe cavity AO)
  const pedestalWoodMaterial = new THREE.MeshPhysicalMaterial({
    map: pedestalAlbedo,
    bumpMap: pedestalMicro.bumpMap,
    bumpScale: 0.015,
    roughnessMap: pedestalMicro.roughnessMap,
    aoMap: pedestalCavityAO,
    aoMapIntensity: 0.86,
    color: palette.woodTintHex,
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    ior: 1.54,
    reflectivity: 0.75,
    envMapIntensity: 0.92,
  });

  const metalMaps = createBrushedMetalMaps(options.maxAnisotropy);
  // Velvety burnished satin antique brass (rich photographic bronze-gold, zero blinding chrome glare)
  const metalMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.metalHex,
    bumpMap: metalMaps.bumpMap,
    bumpScale: 0.007,
    roughnessMap: metalMaps.roughnessMap,
    metalness: 0.92,
    roughness: 0.34,
    anisotropy: 0.34,
    anisotropyRotation: 0,
    clearcoat: 0.0,
    envMapIntensity: 0.92,
  });

  const snowMaps = createSnowSurfaceMaps(options.maxAnisotropy);
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b4,
    bumpMap: snowMaps.bumpMap,
    bumpScale: 0.044,
    roughnessMap: snowMaps.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.34,
  });

  // Translucent frosted snow floor illuminated softly from underneath by the recessed 2700K base LED
  const snowFloorLights = createSnowFloorLightingTexture(options.maxAnisotropy);
  const snowFloorMat = new THREE.MeshStandardMaterial({
    map: snowFloorLights.map,
    emissive: 0xe69c46,
    emissiveMap: snowFloorLights.emissiveMap,
    emissiveIntensity: 0.22,
    bumpMap: snowMaps.bumpMap,
    bumpScale: 0.052,
    roughnessMap: snowMaps.roughnessMap,
    color: 0x9da9b8,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.36,
  });

  const contactShadowTex = createContactShadowTexture();
  const directionalShadowTex = createDirectionalSoftShadowTexture();
  const glowTex = createCandleGlowTexture();
  const causticTex = createGlassCausticTexture();
  const tableCausticTex = createTableLensCausticTexture();

  disposables.push(
    pedestalAlbedo,
    pedestalMicro.bumpMap,
    pedestalMicro.roughnessMap,
    pedestalCavityAO,
    pedestalWoodMaterial,
    metalMaps.bumpMap,
    metalMaps.roughnessMap,
    metalMaterial,
    snowMaps.bumpMap,
    snowMaps.roughnessMap,
    snowMat,
    snowFloorLights.map,
    snowFloorLights.emissiveMap,
    snowFloorMat,
    contactShadowTex,
    directionalShadowTex,
    glowTex,
    causticTex,
    tableCausticTex
  );

  // Hero Snow Globe Root (pivoted at y = 0 so brass feet sit flush on desk)
  const globeRoot = new THREE.Group();
  globeRoot.position.set(0, 0.018, 0);
  scene.add(globeRoot);

  // 1. Pedestal + Beaded Bezel + Etched Brushed-Brass Plaque + Winding Key
  const { pedestalGroup, plaqueMesh, windingKeyGroup, keyHit } = buildPedestal(
    options.finish,
    pedestalWoodMaterial,
    metalMaterial,
    options.plaqueMaps,
    contactShadowTex,
    disposables
  );
  globeRoot.add(pedestalGroup);

  // 2. Rotating Miniature Turntable inside the Glass Dome
  const turntableGroup = new THREE.Group();
  turntableGroup.position.y = SNOW_FLOOR_Y;
  globeRoot.add(turntableGroup);

  // Sculpted snowdrift floor with exact planar top-down UVs for lighting/AO map registration
  const moundGeo = new THREE.SphereGeometry(1.44, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
  moundGeo.scale(1, 0.24, 1);
  const moundPos = moundGeo.attributes.position;
  const moundUv = moundGeo.attributes.uv;
  for (let i = 0; i < moundPos.count; i++) {
    const x = moundPos.getX(i);
    const y = moundPos.getY(i);
    const z = moundPos.getZ(i);
    const drift = Math.sin(x * 2.5 + 0.4) * Math.cos(z * 2.2) * 0.032;
    moundPos.setY(i, y + drift);
    moundUv.setXY(i, x / 2.88 + 0.5, 1.0 - (z / 2.88 + 0.5));
  }
  moundGeo.computeVertexNormals();
  const moundMesh = new THREE.Mesh(moundGeo, snowFloorMat);
  moundMesh.position.y = -0.18;
  moundMesh.receiveShadow = true;
  turntableGroup.add(moundMesh);
  disposables.push(moundGeo);

  // Grounded cobblestone stepping path leading from chalet toward couple
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x766d64, roughness: 0.9 });
  const stoneGeo = new THREE.CylinderGeometry(0.098, 0.114, 0.032, 9);
  disposables.push(stoneMat, stoneGeo);
  const pathCoords: Array<[number, number, number]> = [
    [0.22, 0.145, 0.02],
    [0.14, 0.155, 0.26],
    [0.06, 0.145, 0.50],
    [0.12, 0.125, 0.74],
    [0.20, 0.095, 0.96],
  ];
  pathCoords.forEach(([px, py, pz], idx) => {
    const st = new THREE.Mesh(stoneGeo, stoneMat);
    st.position.set(px, py, pz);
    st.scale.set(1.12 - idx * 0.04, 1, 0.76);
    st.rotation.y = idx * 0.5;
    turntableGroup.add(st);
  });

  // Hero Flocked Norway Spruce Christmas Tree (left-back quadrant)
  const {
    tree,
    fairyLightMaterials,
    fairyHaloMats,
    starMaterial,
    starMesh,
    starHaloMat,
    starHalo,
    memoryOrnaments,
    treeHit,
  } = buildChristmasTree(
    metalMaterial,
    snowMat,
    glowTex,
    disposables
  );
  tree.position.set(-0.44, 0.08, -0.34);
  turntableGroup.add(tree);

  // Miniature Handcrafted Alpine Log Chalet (right-back quadrant)
  const { cabin, cabinWindowMat, cabinPorchHaloMat } = buildNordicCabin(
    snowMat,
    pedestalAlbedo,
    pedestalMicro.bumpMap,
    glowTex,
    options.maxAnisotropy,
    disposables
  );
  cabin.position.set(0.48, 0.08, -0.44);
  cabin.rotation.y = -0.44;
  turntableGroup.add(cabin);

  // Vintage Streetlamp positioned to the left of the couple
  const { lamp, streetlampBulbMaterial, streetlampPaneMat, streetlampHaloMat } = buildStreetlamp(
    snowMat,
    glowTex,
    disposables
  );
  lamp.position.set(-0.88, 0.04, 0.18);
  turntableGroup.add(lamp);

  // Hand-Painted Porcelain Couple Figurines + soft snow contact shadow
  const coupleGroup = buildCoupleFigurines(options.maxAnisotropy, disposables);
  coupleGroup.position.set(0.02, 0.13, 0.46);
  coupleGroup.rotation.y = 0.06;
  turntableGroup.add(coupleGroup);

  const coupleShadow = addContactShadow(turntableGroup, contactShadowTex, 0.25, 0.02, 0.158, 0.46, 0.52);
  disposables.push(coupleShadow.geo, coupleShadow.mat);

  // Focused spherical-lens refracted lead-crystal caustic arcs resting subtly on the snow floor
  const causticGeo = new THREE.CircleGeometry(1.38, 40);
  const snowCausticMat = new THREE.MeshBasicMaterial({
    map: causticTex,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const causticMesh = new THREE.Mesh(causticGeo, snowCausticMat);
  causticMesh.rotation.x = -Math.PI / 2;
  causticMesh.position.y = 0.168;
  causticMesh.renderOrder = 2;
  causticMesh.userData.excludeFromAO = true;
  turntableGroup.add(causticMesh);
  disposables.push(causticGeo, snowCausticMat);

  // Park Bench, Snowman & Wrapped Gifts
  const miniProps = buildMiniatureProps(snowMat, metalMaterial, disposables);
  turntableGroup.add(miniProps);

  // 3. Crystal-Clear Blown Glass Dome (zero artificial refraction distortion; crisp Fresnel & candle reflections)
  const glassDomeGeo = new THREE.SphereGeometry(DOME_RADIUS, 56, 40);
  const glassDomeMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.015,
    ior: 1.52,
    reflectivity: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    transparent: true,
    opacity: 0.025,
    depthWrite: false,
    envMapIntensity: 0.78,
  });
  const glassDome = new THREE.Mesh(glassDomeGeo, glassDomeMaterial);
  glassDome.position.y = DOME_CENTER_Y;
  glassDome.renderOrder = 10;
  glassDome.userData.excludeFromAO = true;
  globeRoot.add(glassDome);

  // Subtle optical reflection shell (clean grazing Fresnel rim, 3D candle flame catchlight, warm base meniscus)
  const opticalShellGeo = new THREE.SphereGeometry(DOME_RADIUS + 0.008, 56, 40);
  const opticalShellMat = createOpticalGlassShellMaterial();
  const opticalShell = new THREE.Mesh(opticalShellGeo, opticalShellMat);
  opticalShell.position.y = DOME_CENTER_Y;
  opticalShell.renderOrder = 11;
  opticalShell.userData.excludeFromAO = true;
  globeRoot.add(opticalShell);

  disposables.push(glassDomeGeo, glassDomeMaterial, opticalShellGeo, opticalShellMat);

  // Spherical Water-Lens Tabletop Refractive Caustic projected subtly to the right of the music box
  const tableCausticGeo = new THREE.PlaneGeometry(1.85, 1.65);
  const tableCausticMat = new THREE.MeshBasicMaterial({
    map: tableCausticTex,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tableCausticMesh = new THREE.Mesh(tableCausticGeo, tableCausticMat);
  tableCausticMesh.rotation.x = -Math.PI / 2;
  tableCausticMesh.rotation.z = -0.14;
  tableCausticMesh.position.set(2.46, 0.028, 0.22);
  tableCausticMesh.renderOrder = 3;
  tableCausticMesh.userData.excludeFromAO = true;
  scene.add(tableCausticMesh);
  disposables.push(tableCausticGeo, tableCausticMat);

  // 4. Desk & Tabletop Storytelling Environment
  const {
    envGroup,
    envelopeMesh,
    ringBoxLidPivot,
    ringGroup,
    candleFlame,
    candleFlameMat,
    candleWaxMat,
    candleHalo,
    candleHit,
    wishHit,
    photoFramePolaroidGroup,
    photoFrameBrassGroup,
    photoFramePrintMat,
    photoFrameHit,
    windowBackdropMat,
    defaultWindowBackdropTex,
    pedestalCandleShadow,
    candleBaseUmbra,
    ringHit,
    seal,
  } = buildDeskEnvironment(
    options.maxAnisotropy,
    metalMaterial,
    options.envelopeTexture,
    options.photoFrameTexture,
    options.photoFrameStyle,
    contactShadowTex,
    directionalShadowTex,
    glowTex,
    options.onTextureReady,
    disposables
  );
  scene.add(envGroup);

  return {
    globeRoot,
    turntableGroup,
    classicTreeGroup: tree,
    windingKeyGroup,
    coupleGroup,
    plaqueMesh,
    envelopeMesh,
    ringBoxLidPivot,
    ringGroup,
    candleFlame,
    candleFlameMat,
    candleWaxMat,
    candleHalo,
    pedestalCandleShadow,
    candleBaseUmbra,
    opticalShellMat,
    snowCausticMat,
    tableCausticMat,
    tableCausticMesh,
    fairyLightMaterials,
    fairyHaloMats,
    starMaterial,
    starMesh,
    starHaloMat,
    starHalo,
    memoryOrnaments,
    photoFramePolaroidGroup,
    photoFrameBrassGroup,
    photoFramePrintMat,
    streetlampBulbMaterial,
    streetlampPaneMat,
    streetlampHaloMat,
    cabinWindowMat,
    cabinPorchHaloMat,
    snowFloorMat,
    pedestalWoodMaterial,
    metalMaterial,
    glassDomeMaterial,
    windowBackdropMat,
    defaultWindowBackdropTex,
    interactiveMeshes: [
      ...memoryOrnaments.map((m) => m.hitMesh),
      photoFrameHit,
      keyHit,
      envelopeMesh,
      seal,
      ringHit,
      treeHit,
      candleHit,
      wishHit,
    ],
    disposables,
  };
}
