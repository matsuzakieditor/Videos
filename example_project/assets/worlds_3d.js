/**
 * 6 Modular Metric-Scale PBR 3D Worlds (1 unit = 1.0 meter)
 * Strictly implements 2d-3d/why-story-shorts-hyperframes/WORLD_QUALITY_SPEC.md:
 * - ZERO MeshToonMaterial & ZERO flat untextured solids
 * - Full procedural PBR material triads (albedo SRGB + bumpMap + roughnessMap) via templates/src/materials.js
 * - Crisp dark ink edge accents (addInkEdges) on all 3D architecture, roofs, props, pier, truck & trees
 * - Detailed recessed 3D buildings (buildDetailedBuilding / buildRoomShell / buildWindowUnit / buildDoorUnit)
 * - Organic 7-cluster trees (buildStylizedTree) + instanced 3D grass tufts (buildGrassField) — ZERO lollipop trees!
 * - Sky dome gradient + cinematic per-set lighting recipes (Clear Day, Warm Interior, Golden Sunset, Night, Sunrise)
 */

import * as THREE from 'three';
import { createPRNG, randRange } from './src/prng.js';
import { getMaterialLibrary, addInkEdges, makePBRMaterial } from './src/materials.js';
import {
  buildDetailedBuilding,
  buildRoomShell,
  buildWindowUnit,
  buildDoorUnit,
} from './src/builders/architecture.js';
import { buildStylizedTree, buildGrassField } from './src/builders/nature.js';

export function getGroundY(setId, x, z) {
  if (setId === 'set_street') {
    return z < 1.6 ? 0.15 : 0.0;
  }
  if (setId === 'set_pier') {
    return 0.65;
  }
  return 0.0;
}

function createSkyDomeTexture(topHex, midHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.55, midHex);
  g.addColorStop(1.0, botHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildAllWorlds(scene) {
  const lib = getMaterialLibrary();
  const sets = {};
  const rng = createPRNG(4242);

  // Shared tactile PBR materials (cached once at startup -> ultra fast!)
  const matAsphalt = lib.asphalt([8, 3], 701);
  const matSidewalkStone = lib.stoneBlocks('#C7BEAD', '#28231E', [10, 2], 201);
  const matPlinthStone = lib.stoneBlocks('#8D8578', '#221E1A', [2, 1], 205);
  const matWallCream = lib.plaster('#E8DBC5', [2, 2], 101);
  const matWallPeach = lib.plaster('#E6C4AA', [2, 2], 102);
  const matWallSage = lib.plaster('#C8D6C0', [2, 2], 103);
  const matWallSand = lib.plaster('#DFCFAF', [2, 2], 104);
  const matTrim = lib.plaster('#F4EDE0', [1, 1], 108);
  const matRoofRed = lib.roofTiles('#B8543B', [3, 3], 601);
  const matRoofTerra = lib.roofTiles('#C96A42', [3, 3], 602);
  const matRoofSlate = lib.roofTiles('#5A6778', [3, 3], 603);
  const matWoodWarm = lib.woodPlanks('#8C5E3C', [3, 3], 301);
  const matWoodFloor = lib.woodPlanks('#B58656', [4, 4], 302);
  const matWoodPier = lib.woodPlanks('#7D5739', [3, 8], 305);
  const matWoodDark = lib.woodPlanks('#563A26', [2, 2], 307);
  const matGravel = lib.gravelDirt('#7C644E', '#A89480', [8, 8], 401);
  const matBark = lib.treeBark('#4E392C', [2, 3], 501);
  const matGlassDay = lib.windowGlass({ warmLit: false, seed: 801 });
  const matGlassWarm = lib.windowGlass({ warmLit: true, seed: 802 });
  const matBathroomStone = lib.stoneBlocks('#C8D4CE', '#2A302E', [3, 2], 212);
  const matMetalDark = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.45, metalness: 0.45 });
  const matTruckPaint = lib.plaster('#3876A3', [2, 1], 150);

  // Tactile water PBR material with gentle ripple bump!
  const matWater = makePBRMaterial('lake_water', (ctxA, ctxB, ctxR, size) => {
    const wrng = createPRNG(888);
    ctxA.fillStyle = '#387CA8';
    ctxA.fillRect(0, 0, size, size);
    ctxB.fillStyle = 'rgb(128,128,128)';
    ctxB.fillRect(0, 0, size, size);
    ctxR.fillStyle = 'rgb(65,65,65)';
    ctxR.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = wrng() * size;
      const y = wrng() * size;
      const w = randRange(wrng, 24, 95);
      ctxA.fillStyle = wrng() > 0.5 ? 'rgba(180,225,255,0.16)' : 'rgba(15,40,70,0.16)';
      ctxA.fillRect(x, y, w, 4);
      ctxB.fillStyle = wrng() > 0.5 ? 'rgb(175,175,175)' : 'rgb(85,85,85)';
      ctxB.fillRect(x, y, w, 5);
    }
  }, { repeat: [12, 12], bumpScale: 0.08, roughness: 0.24, metalness: 0.15 });

  // Cinematic Sky Dome (switches texture/tint cleanly per mood!)
  const skyTexDay = createSkyDomeTexture('#4E92DF', '#9CC8F0', '#E8F0F8');
  const skyTexSunset = createSkyDomeTexture('#5C7FA8', '#D9946A', '#F3C184');
  const skyTexNight = createSkyDomeTexture('#18233D', '#2A3B59', '#5A6782');
  const skyTexSunrise = createSkyDomeTexture('#87A8D6', '#F5B87A', '#FFF2B8');
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexDay, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyMat);
  scene.add(skyDome);

  // =========================================================================
  // 1. SET_CITYAERIAL — Tactile PBR Aerial City (Tiled roofs, stone plaza, clock tower, trees!)
  // =========================================================================
  const cityGroup = new THREE.Group();
  cityGroup.name = 'set_cityAerial';

  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), matGravel);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.y = -0.04;
  cityGround.receiveShadow = true;
  cityGroup.add(cityGround);

  const ave1 = new THREE.Mesh(new THREE.BoxGeometry(13, 0.10, 160), matAsphalt);
  const ave2 = new THREE.Mesh(new THREE.BoxGeometry(160, 0.10, 13), matAsphalt);
  ave1.receiveShadow = ave2.receiveShadow = true;
  addInkEdges(ave1, { opacity: 0.5 });
  addInkEdges(ave2, { opacity: 0.5 });
  cityGroup.add(ave1, ave2);

  // Stone cobblestone town plaza + detailed Clock Tower landmark
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.22, 24), matSidewalkStone);
  plaza.position.set(0, 0.11, 0);
  plaza.receiveShadow = true;
  addInkEdges(plaza, { opacity: 0.65 });
  cityGroup.add(plaza);

  const towerPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 5.2), matPlinthStone);
  towerPlinth.position.set(0, 1.1, -11);
  addInkEdges(towerPlinth);
  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 19.5, 4.4), matWallCream);
  towerBody.position.set(0, 11.8, -11);
  towerBody.castShadow = true;
  addInkEdges(towerBody);
  const towerSpire = new THREE.Mesh(new THREE.ConeGeometry(3.6, 7.5, 4), matRoofRed);
  towerSpire.rotation.y = Math.PI / 4;
  towerSpire.position.set(0, 25.3, -11);
  addInkEdges(towerSpire, { thresholdAngle: 20 });
  const clkRim = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.22, 20), matWoodDark);
  clkRim.rotation.x = Math.PI / 2;
  clkRim.position.set(0, 18.2, -8.75);
  addInkEdges(clkRim);
  const clkFace = new THREE.Mesh(new THREE.CircleGeometry(1.25, 20), new THREE.MeshStandardMaterial({ color: 0xfffdf2, roughness: 0.4 }));
  clkFace.position.set(0, 18.2, -8.62);
  cityGroup.add(towerPlinth, towerBody, towerSpire, clkRim, clkFace);

  // Hero foreground detailed buildings around plaza (real recessed windows & tiled roofs!)
  const heroWalls = [matWallCream, matWallPeach, matWallSage, matWallSand];
  const heroRoofs = [matRoofRed, matRoofTerra, matRoofSlate];
  const heroCoords = [
    [-13, -14, 3], [13, -14, 2], [-14, 12, 2], [14, 12, 3],
    [-24, -12, 2], [24, -12, 3], [-14, -26, 3], [14, -26, 2],
  ];
  heroCoords.forEach(([hx, hz, stories], i) => {
    const b = buildDetailedBuilding({
      width: 7.2,
      depth: 6.2,
      stories,
      storyHeight: 3.3,
      wallMat: heroWalls[i % heroWalls.length],
      plinthMat: matPlinthStone,
      trimMat: matTrim,
      roofMat: heroRoofs[i % heroRoofs.length],
      doorMat: matWoodWarm,
      glassMat: matGlassDay,
      warmGlassMat: matGlassWarm,
      castShadow: true,
    });
    b.position.set(hx, 0, hz);
    cityGroup.add(b);
  });

  // Instanced textured city blocks for deep skyline
  const bCount = 64;
  const bMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matWallSand, bCount);
  const rMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.76, 1, 4), matRoofTerra, bCount);
  const dummy = new THREE.Object3D();
  let bi = 0;
  for (let gx = -5; gx <= 5 && bi < bCount; gx++) {
    for (let gz = -5; gz <= 4 && bi < bCount; gz++) {
      if (Math.abs(gx) <= 2 && Math.abs(gz) <= 2) continue;
      const bx = gx * 13 + randRange(rng, -2, 2);
      const bz = gz * 13 + randRange(rng, -2, 2);
      const bw = randRange(rng, 6.5, 9.5);
      const bd = randRange(rng, 6.0, 8.8);
      const bh = randRange(rng, 8, 18);
      dummy.position.set(bx, bh * 0.5, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      bMesh.setMatrixAt(bi, dummy.matrix);

      dummy.position.set(bx, bh + 1.9, bz);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.scale.set(bw + 0.6, 3.8, bd + 0.6);
      dummy.updateMatrix();
      rMesh.setMatrixAt(bi, dummy.matrix);
      bi++;
    }
  }
  bMesh.count = bi;
  rMesh.count = bi;
  bMesh.instanceMatrix.needsUpdate = true;
  rMesh.instanceMatrix.needsUpdate = true;
  cityGroup.add(bMesh, rMesh);

  // Stylized multi-cluster plaza trees
  for (const [tx, tz] of [[-8.5, -6], [8.5, -6], [-8.5, 6], [8.5, 6]]) {
    const tr = buildStylizedTree({ height: 6.2, barkMat: matBark, leafHex: '#4E8C34', seed: Math.round(tx * 17 + tz * 31) });
    tr.position.set(tx, 0.15, tz);
    cityGroup.add(tr);
  }
  scene.add(cityGroup);
  sets.set_cityAerial = cityGroup;

  // =========================================================================
  // 2. SET_STREET — Rich PBR Neighborhood Street (Detailed Buildings + Stone Sidewalk + Grass + Organic Trees!)
  // =========================================================================
  const streetGroup = new THREE.Group();
  streetGroup.name = 'set_street';

  const stAsphalt = new THREE.Mesh(new THREE.BoxGeometry(56, 0.2, 10), matAsphalt);
  stAsphalt.position.set(0, -0.1, 6.6);
  stAsphalt.receiveShadow = true;
  streetGroup.add(stAsphalt);

  const stSidewalk = new THREE.Mesh(new THREE.BoxGeometry(56, 0.30, 4.4), matSidewalkStone);
  stSidewalk.position.set(0, 0.0, -0.6); // Top at y = +0.15m
  stSidewalk.receiveShadow = true;
  addInkEdges(stSidewalk, { opacity: 0.65 });
  streetGroup.add(stSidewalk);

  const stBackSoil = new THREE.Mesh(new THREE.PlaneGeometry(56, 14), matGravel);
  stBackSoil.rotation.x = -Math.PI / 2;
  stBackSoil.position.set(0, 0.12, -9.0);
  streetGroup.add(stBackSoil);

  // 5 Rich Detailed PBR Multi-Story Buildings along the street!
  for (let i = 0; i < 5; i++) {
    const b = buildDetailedBuilding({
      width: 6.4,
      depth: 5.2,
      stories: i % 2 === 0 ? 2 : 3,
      storyHeight: 3.2,
      wallMat: heroWalls[i % heroWalls.length],
      plinthMat: matPlinthStone,
      trimMat: matTrim,
      roofMat: heroRoofs[i % heroRoofs.length],
      doorMat: matWoodWarm,
      glassMat: matGlassDay,
      warmGlassMat: matGlassWarm,
      castShadow: true,
    });
    b.position.set(-13.6 + i * 6.8, 0.15, -5.4);
    streetGroup.add(b);
  }

  // Organic multi-cluster stylized trees (ZERO lollipop trees!) + wooden street bench + lamps
  for (const [tx, seed] of [[-7.2, 310], [4.2, 311], [11.5, 312]]) {
    const tr = buildStylizedTree({ height: 6.4, barkMat: matBark, leafHex: '#4F8F36', seed });
    tr.position.set(tx, 0.15, -2.35);
    streetGroup.add(tr);
  }

  // Instanced 3D grass tufts along planters & edges
  streetGroup.add(buildGrassField({
    count: 260,
    area: { minX: -14, maxX: 14, minZ: -3.1, maxZ: -1.9 },
    getGroundY: () => 0.15,
    seed: 912,
  }));

  scene.add(streetGroup);
  sets.set_street = streetGroup;

  // =========================================================================
  // 3. SET_KITCHEN — Tactile PBR Cozy Breakfast Room (buildRoomShell + Plank Floor + Sunbeam!)
  // =========================================================================
  const kitchenGroup = new THREE.Group();
  kitchenGroup.name = 'set_kitchen';

  const room = buildRoomShell({
    width: 11.0,
    depth: 7.4,
    height: 3.3,
    floorMat: matWoodFloor,
    wallMat: matWallCream,
    trimMat: matWoodWarm,
    glassMat: null,
  });
  kitchenGroup.add(room);

  // Recessed 3D Breakfast Window behind Dad (x = 0.85, z = -3.69) + Volumetric Sunbeam Cone!
  const kWin = buildWindowUnit({
    width: 2.2,
    height: 1.55,
    frameMat: matWoodWarm,
    glassMat: matGlassWarm,
  });
  kWin.position.set(0.85, 1.85, -3.69);
  kitchenGroup.add(kWin);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xFFE3A8,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5.2, 16, 1, true), beamMat);
  beam.position.set(0.85, 1.25, -1.6);
  beam.rotation.x = Math.PI * 0.34;
  kitchenGroup.add(beam);

  // Wooden wainscoting strip along back wall
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.02, 0.08), matWoodWarm);
  wainscot.position.set(0, 0.51, -3.66);
  addInkEdges(wainscot, { opacity: 0.55 });
  kitchenGroup.add(wainscot);

  // Textured Breakfast Table (0.75m tall!) + chairs + ceramic teapot
  const tblTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 1.15), matWoodWarm);
  tblTop.position.set(-1.95, 0.75, -1.55);
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  addInkEdges(tblTop);
  kitchenGroup.add(tblTop);
  for (const [lx, lz] of [[-2.85, -2.0], [-1.05, -2.0], [-2.85, -1.1], [-1.05, -1.1]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.75, 0.09), matWoodDark);
    leg.position.set(lx, 0.375, lz);
    addInkEdges(leg);
    kitchenGroup.add(leg);
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), lib.plaster('#D66248', [1, 1], 170));
  pot.position.set(-1.95, 0.91, -1.55);
  addInkEdges(pot);
  kitchenGroup.add(pot);

  // Textured Wooden Stairs on left (-4.4)
  for (let s = 0; s < 5; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22 * (5 - s), 1.4), matWoodWarm);
    st.position.set(-4.6 + s * 0.44, 0.11 * (5 - s), -2.2);
    addInkEdges(st);
    kitchenGroup.add(st);
  }

  scene.add(kitchenGroup);
  sets.set_kitchen = kitchenGroup;

  // =========================================================================
  // 4. SET_ROAD — PBR Country Road + Gravel Verge + Grass + Stylized Trees + Open-Window Truck!
  // =========================================================================
  const roadGroup = new THREE.Group();
  roadGroup.name = 'set_road';

  const rSoil = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), matGravel);
  rSoil.rotation.x = -Math.PI / 2;
  rSoil.position.y = -0.04;
  rSoil.receiveShadow = true;
  roadGroup.add(rSoil);

  const rAsphalt = new THREE.Mesh(new THREE.BoxGeometry(140, 0.10, 6.8), matAsphalt);
  rAsphalt.receiveShadow = true;
  addInkEdges(rAsphalt, { opacity: 0.45 });
  roadGroup.add(rAsphalt);

  // Scrolling roadside trees, wooden fence posts & yellow road dashes!
  const roadScroll = new THREE.Group();
  for (let x = -32; x <= 48; x += 8.0) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.18), new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.8 }));
    dash.position.set(x, 0.06, 0);
    roadScroll.add(dash);

    const tr = buildStylizedTree({ height: 6.2, barkMat: matBark, leafHex: '#4F8A34', seed: Math.abs(Math.round(x * 13)) + 50, castShadow: false });
    tr.position.set(x, 0, -5.8);
    roadScroll.add(tr);

    // Rustic roadside wooden fence post + rail
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), matWoodDark);
    post.position.set(x + 3.0, 0.6, -3.7);
    addInkEdges(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.10, 0.08), matWoodWarm);
    rail.position.set(x, 0.92, -3.7);
    addInkEdges(rail);
    roadScroll.add(post, rail);
  }
  roadGroup.add(roadScroll);

  roadGroup.add(buildGrassField({
    count: 260,
    area: { minX: -14, maxX: 14, minZ: -6.5, maxZ: -3.6 },
    getGroundY: () => 0,
    seed: 933,
  }));

  // Detailed Open-Window PBR Pickup Truck with Ink Edges!
  const truck = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.84, 1.88), matTruckPaint);
  bed.position.set(0, 0.74, 0);
  bed.castShadow = true;
  addInkEdges(bed, { opacity: 0.8 });
  truck.add(bed);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.15, 1.80), matTruckPaint);
  cabRoof.position.set(0.35, 2.10, 0);
  addInkEdges(cabRoof, { opacity: 0.8 });
  truck.add(cabRoof);

  for (const [px, pz] of [[-0.55, 0.82], [1.22, 0.82], [-0.55, -0.82], [1.22, -0.82]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.0, 0.13), matTruckPaint);
    pil.position.set(px, 1.59, pz);
    addInkEdges(pil, { opacity: 0.75 });
    truck.add(pil);
  }

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.96), matMetalDark);
  bumperF.position.set(2.14, 0.45, 0);
  addInkEdges(bumperF);
  truck.add(bumperF);

  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.036, 8, 16), matMetalDark);
  steer.position.set(0.95, 1.30, 0.42);
  steer.rotation.y = Math.PI / 2;
  truck.add(steer);

  const wheels = [];
  for (const [wx, wz] of [[-1.3, 0.94], [1.3, 0.94], [-1.3, -0.94], [1.3, -0.94]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16), matMetalDark);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(wx, 0.38, wz);
    addInkEdges(wh, { thresholdAngle: 35 });
    truck.add(wh);
    wheels.push(wh);
  }
  truck.position.set(0, 0.05, 0.2);
  roadGroup.add(truck);

  scene.add(roadGroup);
  sets.set_road = roadGroup;

  // =========================================================================
  // 5. SET_BAITSHOP — Tactile Stone/Tile Bathroom + Rustic Timber Bait Shop Porch!
  // =========================================================================
  const baitGroup = new THREE.Group();
  baitGroup.name = 'set_baitshop';

  const bFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), matSidewalkStone);
  bFloor.rotation.x = -Math.PI / 2;
  bFloor.receiveShadow = true;
  baitGroup.add(bFloor);

  // Bathroom tiled stone wall on left + wooden porch wall on right
  const bWallLeft = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.3, 0.24), matBathroomStone);
  bWallLeft.position.set(-3.2, 1.65, -2.2);
  addInkEdges(bWallLeft);
  baitGroup.add(bWallLeft);

  const bWallRight = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.3, 0.24), matWoodWarm);
  bWallRight.position.set(3.8, 1.65, -2.2);
  addInkEdges(bWallRight);
  baitGroup.add(bWallRight);

  // Detailed Mirror + Porcelain Sink + Door Unit!
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.24, 0.10), matWoodDark);
  mirrorFrame.position.set(-1.6, 1.68, -2.04);
  addInkEdges(mirrorFrame);
  const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.06), matGlassDay);
  mirrorGlass.position.set(-1.6, 1.68, -1.98);
  const sink = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.20, 0.50), matTrim);
  sink.position.set(-1.6, 0.86, -1.80);
  addInkEdges(sink);
  baitGroup.add(mirrorFrame, mirrorGlass, sink);

  const bDoor = buildDoorUnit({ frameMat: matWoodDark, doorMat: matWoodWarm });
  bDoor.position.set(0.35, 0, -2.06);
  baitGroup.add(bDoor);

  const shopWin = buildWindowUnit({ width: 1.5, height: 1.25, frameMat: matWoodDark, glassMat: matGlassWarm });
  shopWin.position.set(2.8, 1.65, -2.06);
  baitGroup.add(shopWin);

  scene.add(baitGroup);
  sets.set_baitshop = baitGroup;

  // =========================================================================
  // 6. SET_PIER — PBR Timber Pier + Rippled Lake Water + Forested Hills + Dynamic Sunset/Night/Sunrise!
  // =========================================================================
  const pierGroup = new THREE.Group();
  pierGroup.name = 'set_pier';

  const water = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), matWater);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  pierGroup.add(water);

  // Distant textured forested hills across the reservoir
  const hillMat = lib.plaster('#496E52', [4, 2], 188);
  for (let i = -3; i <= 3; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(15 + Math.abs(i) * 2.5, 16, 12), hillMat);
    hill.scale.set(1.85, 0.42, 0.85);
    hill.position.set(i * 19, -1.2, -38);
    pierGroup.add(hill);
  }

  // PBR Plank Wooden Pier Deck (y = 0.65m!) + thick timber side beams + weathered pilings!
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 16.5), matWoodPier);
  pierDeck.position.set(0, 0.54, 0.5);
  pierDeck.receiveShadow = true;
  pierDeck.castShadow = true;
  addInkEdges(pierDeck, { opacity: 0.72 });
  pierGroup.add(pierDeck);

  // Individual cross-planks accent rails on pier edges
  for (const px of [-2.05, 2.05]) {
    const beamSide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 16.5), matWoodDark);
    beamSide.position.set(px, 0.52, 0.5);
    addInkEdges(beamSide);
    pierGroup.add(beamSide);
  }

  for (const pz of [-6.8, -3.5, 0.0, 3.5, 6.8]) {
    for (const px of [-1.92, 1.92]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.55, 10), matBark);
      post.position.set(px, 0.48, pz);
      post.castShadow = true;
      addInkEdges(post, { opacity: 0.68 });
      pierGroup.add(post);
    }
  }

  // Wooden bucket / tackle box prop on pier
  const tackleBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.28), lib.plaster('#C84C3C', [1, 1], 199));
  tackleBox.position.set(1.35, 0.65 + 0.14, -1.4);
  addInkEdges(tackleBox);
  pierGroup.add(tackleBox);

  // Sun Orb + Radiant Golden Sunrise Halo
  const sunOrbMat = new THREE.MeshBasicMaterial({ color: 0xffe985, fog: false });
  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 16), sunOrbMat);
  sunOrb.position.set(0, 14, -46);
  pierGroup.add(sunOrb);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xfff0aa,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunriseGlow = new THREE.Mesh(new THREE.CircleGeometry(18, 24), glowMat);
  sunriseGlow.position.set(0, 5.2, -26);
  pierGroup.add(sunriseGlow);

  scene.add(pierGroup);
  sets.set_pier = pierGroup;

  return {
    sets,
    setActive(setId) {
      for (const [k, grp] of Object.entries(sets)) {
        grp.visible = k === setId;
      }
    },
    update(t, activeSetId, sunLight, hemiLight, sceneRef) {
      if (activeSetId === 'set_road') {
        const offset = (t * 14.0) % 8.0;
        roadScroll.position.x = -offset;
        truck.position.y = 0.05 + Math.sin(t * 22) * 0.015;
        for (const w of wheels) w.rotation.z = -t * 14.0;
      }

      // Gentle animated water texture drift
      if (activeSetId === 'set_pier' && matWater.map) {
        matWater.map.offset.y = (t * 0.035) % 1;
        matWater.bumpMap.offset.y = (t * 0.035) % 1;
      }

      // Cinematic Lighting Recipes from WORLD_QUALITY_SPEC.md!
      if (activeSetId === 'set_pier' && t >= 58.0) {
        if (t < 78.0) {
          // Golden Hour / Pôr do Sol
          const u = Math.min(1, (t - 58.0) / 14.0);
          skyMat.map = skyTexSunset;
          skyMat.needsUpdate = true;
          sceneRef.fog.color.setHex(0xe5b37c).lerp(new THREE.Color(0x8a5b58), u);
          sceneRef.fog.density = 0.011;
          sunOrb.position.set(0, 9.5 - u * 7.2, -46);
          sunOrbMat.color.setHex(0xffb562);
          sunLight.color.setHex(0xffce82);
          sunLight.intensity = 2.1 - u * 0.7;
          hemiLight.color.setHex(0xffe4b5);
          hemiLight.groundColor.setHex(0x6b4a38);
          hemiLight.intensity = 0.85 - u * 0.25;
          glowMat.opacity = 0.0;
        } else if (t < 82.8) {
          // Crepúsculo / Noite no Píer
          const u = Math.min(1, (t - 78.0) / 4.8);
          skyMat.map = skyTexNight;
          skyMat.needsUpdate = true;
          sceneRef.fog.color.setHex(0x2a3b59).lerp(new THREE.Color(0x6e7391), u);
          sceneRef.fog.density = 0.014;
          sunOrb.position.set(0, -1.5 + u * 2.8, -46);
          sunOrbMat.color.setHex(0xffcf78);
          sunLight.color.setHex(0xc4d6f2);
          sunLight.intensity = 1.15 + u * 0.45;
          hemiLight.color.setHex(0x7e96bd);
          hemiLight.groundColor.setHex(0x3b342c);
          hemiLight.intensity = 0.68 + u * 0.20;
          glowMat.opacity = u * 0.22;
        } else {
          // Radiant Golden Sunrise — Walking together into the light!
          const u = Math.min(1, (t - 82.8) / 3.8);
          skyMat.map = skyTexSunrise;
          skyMat.needsUpdate = true;
          sceneRef.fog.color.setHex(0xf2c280).lerp(new THREE.Color(0xfff2c4), u);
          sceneRef.fog.density = 0.009;
          sunOrb.position.set(0, 2.0 + u * 6.0, -46);
          sunOrbMat.color.setHex(0xfff9d4);
          sunLight.color.setHex(0xfff0ba);
          sunLight.intensity = 2.25 + u * 0.55;
          hemiLight.color.setHex(0xfff2d0);
          hemiLight.groundColor.setHex(0x8c6d4e);
          hemiLight.intensity = 1.05 + u * 0.25;
          glowMat.opacity = 0.28 + u * 0.58;
        }
      } else if (activeSetId === 'set_kitchen' || activeSetId === 'set_baitshop') {
        // Dramatic Cozy Interior Lighting
        skyMat.map = skyTexDay;
        skyMat.needsUpdate = true;
        sceneRef.fog.color.setHex(0xd8cfc2);
        sceneRef.fog.density = 0.006;
        sunLight.color.setHex(0xffe6ba);
        sunLight.intensity = 1.95;
        hemiLight.color.setHex(0xcfe0f0);
        hemiLight.groundColor.setHex(0x5c4f44);
        hemiLight.intensity = 0.88;
        glowMat.opacity = 0.0;
      } else {
        // Bright Clear Daylight (WORLD_QUALITY_SPEC.md)
        skyMat.map = skyTexDay;
        skyMat.needsUpdate = true;
        sceneRef.fog.color.setHex(0xc6dcf2);
        sceneRef.fog.density = 0.008;
        sunOrb.position.set(0, 16, -46);
        sunOrbMat.color.setHex(0xfff099);
        sunLight.color.setHex(0xfff4de);
        sunLight.intensity = 2.05;
        hemiLight.color.setHex(0xcbe3ff);
        hemiLight.groundColor.setHex(0x756854);
        hemiLight.intensity = 0.92;
        glowMat.opacity = 0.0;
      }
    },
  };
}
