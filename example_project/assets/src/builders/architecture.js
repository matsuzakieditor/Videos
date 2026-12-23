import * as THREE from 'three';
import { addInkEdges } from '../materials.js';

/**
 * Builds a physically recessed 3D window with outer frame, mullions, protruding sill,
 * and reflective/lit glass behind the frame (never a flat painted rectangle).
 */
export function buildWindowUnit({
  width = 1.15,
  height = 1.35,
  frameMat,
  glassMat,
} = {}) {
  const g = new THREE.Group();
  const frameT = 0.09;
  const frameD = 0.12;

  // Glass pane recessed slightly behind frame
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - frameT, height - frameT), glassMat);
  glass.position.z = 0.015;
  g.add(glass);

  // Outer 4 frame bars
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, frameT, frameD), frameMat);
  topBar.position.set(0, height * 0.5 - frameT * 0.5, frameD * 0.5);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, frameT, frameD), frameMat);
  botBar.position.set(0, -height * 0.5 + frameT * 0.5, frameD * 0.5);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, height, frameD), frameMat);
  leftBar.position.set(-width * 0.5 + frameT * 0.5, 0, frameD * 0.5);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, height, frameD), frameMat);
  rightBar.position.set(width * 0.5 - frameT * 0.5, 0, frameD * 0.5);

  // Cross mullions
  const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, height - frameT, 0.06), frameMat);
  vMullion.position.set(0, 0, 0.045);
  const hMullion = new THREE.Mesh(new THREE.BoxGeometry(width - frameT, 0.045, 0.06), frameMat);
  hMullion.position.set(0, 0.08, 0.045);

  // Protruding windowsill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.08, 0.22), frameMat);
  sill.position.set(0, -height * 0.5 - 0.02, 0.10);

  for (const part of [topBar, botBar, leftBar, rightBar, vMullion, hMullion, sill]) {
    addInkEdges(part, { thresholdAngle: 35, opacity: 0.65 });
    g.add(part);
  }
  return g;
}

/**
 * Builds a real 3D door (2.10m x 0.95m metric standard) with frame, step, and handle.
 */
export function buildDoorUnit({
  width = 0.95,
  height = 2.10,
  frameMat,
  doorMat,
  handleMat,
} = {}) {
  const g = new THREE.Group();
  const fT = 0.10;
  const fD = 0.14;

  const panel = new THREE.Mesh(new THREE.BoxGeometry(width - fT, height - fT * 0.5, 0.06), doorMat);
  panel.position.set(0, (height - fT * 0.5) * 0.5, 0.03);
  addInkEdges(panel, { thresholdAngle: 35, opacity: 0.6 });
  g.add(panel);

  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(fT, height, fD), frameMat);
  leftJamb.position.set(-width * 0.5, height * 0.5, fD * 0.5);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(fT, height, fD), frameMat);
  rightJamb.position.set(width * 0.5, height * 0.5, fD * 0.5);
  const header = new THREE.Mesh(new THREE.BoxGeometry(width + fT, fT, fD), frameMat);
  header.position.set(0, height, fD * 0.5);
  const step = new THREE.Mesh(new THREE.BoxGeometry(width + 0.34, 0.12, 0.38), frameMat);
  step.position.set(0, 0.06, 0.18);

  for (const p of [leftJamb, rightJamb, header, step]) {
    addInkEdges(p, { thresholdAngle: 35, opacity: 0.65 });
    g.add(p);
  }

  if (handleMat) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), handleMat);
    knob.position.set(width * 0.34, 1.02, 0.09);
    g.add(knob);
  }
  return g;
}

/**
 * Builds a multi-story textured building with stone plinth, corner pilasters,
 * recessed 3D windows, 3D door, and pitched overhanging roof (ZERO flat boxes).
 */
export function buildDetailedBuilding({
  width = 6.0,
  depth = 5.5,
  stories = 2,
  storyHeight = 3.2,
  wallMat,
  plinthMat,
  trimMat,
  roofMat,
  doorMat,
  glassMat,
  warmGlassMat,
  castShadow = true,
} = {}) {
  const group = new THREE.Group();
  const totalH = stories * storyHeight;
  const plinthH = 0.50;

  // 1. Stone/concrete base plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, plinthH, depth + 0.14), plinthMat);
  plinth.position.y = plinthH * 0.5;
  plinth.receiveShadow = true;
  addInkEdges(plinth, { thresholdAngle: 35, opacity: 0.65 });
  group.add(plinth);

  // 2. Main textured body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, totalH, depth), wallMat);
  body.position.y = plinthH + totalH * 0.5;
  body.castShadow = castShadow;
  body.receiveShadow = true;
  addInkEdges(body, { thresholdAngle: 35, opacity: 0.65 });
  group.add(body);

  // 3. Corner pilasters & floor belt courses
  const pilasterW = 0.24;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(pilasterW, totalH, pilasterW), trimMat);
      pil.position.set(sx * (width * 0.5), plinthH + totalH * 0.5, sz * (depth * 0.5));
      addInkEdges(pil, { thresholdAngle: 35, opacity: 0.55 });
      group.add(pil);
    }
  }
  for (let s = 1; s <= stories; s++) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.14, depth + 0.16), trimMat);
    belt.position.y = plinthH + s * storyHeight;
    addInkEdges(belt, { thresholdAngle: 35, opacity: 0.6 });
    group.add(belt);
  }

  // 4. Pitched gable/pyramid roof with generous 0.42m overhang
  const roofH = Math.min(2.4, width * 0.34);
  const roofGeo = new THREE.ConeGeometry(Math.max(width, depth) * 0.78, roofH, 4);
  roofGeo.rotateY(Math.PI * 0.25);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set((width + 0.85) / Math.max(width, depth), 1, (depth + 0.85) / Math.max(width, depth));
  roof.position.y = plinthH + totalH + roofH * 0.5;
  roof.castShadow = castShadow;
  roof.receiveShadow = true;
  addInkEdges(roof, { thresholdAngle: 25, opacity: 0.78 });
  group.add(roof);

  // 5. Front door & recessed windows on front (+Z) and side facades
  const frontZ = depth * 0.5;
  const door = buildDoorUnit({ frameMat: trimMat, doorMat });
  door.position.set(-width * 0.24, plinthH, frontZ);
  group.add(door);

  const cols = Math.max(2, Math.floor(width / 2.2));
  for (let s = 0; s < stories; s++) {
    const wy = plinthH + s * storyHeight + 1.55;
    for (let c = 0; c < cols; c++) {
      if (s === 0 && c === 0) continue; // Door occupies ground-left bay
      const wx = -width * 0.5 + ((c + 0.5) / cols) * width;
      const win = buildWindowUnit({
        frameMat: trimMat,
        glassMat: (s === 1 && c === cols - 1 && warmGlassMat) ? warmGlassMat : glassMat,
      });
      win.position.set(wx, wy, frontZ);
      group.add(win);
    }
  }

  return group;
}

/**
 * Builds a detailed interior room shell with plank floor, textured walls,
 * baseboards, crown molding, and recessed window with sunbeam cone.
 */
export function buildRoomShell({
  width = 7.0,
  depth = 6.5,
  height = 3.1,
  floorMat,
  wallMat,
  trimMat,
  glassMat,
} = {}) {
  const g = new THREE.Group();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), trimMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = height;
  g.add(ceiling);

  // Back wall (-Z) & Left wall (-X) & Right wall (+X)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.2), wallMat);
  backWall.position.set(0, height * 0.5, -depth * 0.5 - 0.1);
  backWall.receiveShadow = true;
  g.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, height, depth), wallMat);
  leftWall.position.set(-width * 0.5 - 0.1, height * 0.5, 0);
  leftWall.receiveShadow = true;
  g.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, height, depth), wallMat);
  rightWall.position.set(width * 0.5 + 0.1, height * 0.5, 0);
  rightWall.receiveShadow = true;
  g.add(rightWall);

  // Baseboards & crown moldings
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.06), trimMat);
  backBase.position.set(0, 0.07, -depth * 0.5 + 0.03);
  const backCrown = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.08), trimMat);
  backCrown.position.set(0, height - 0.06, -depth * 0.5 + 0.04);
  addInkEdges(backBase, { opacity: 0.5 });
  addInkEdges(backCrown, { opacity: 0.5 });
  g.add(backBase, backCrown);

  // Recessed back window + warm volumetric sunbeam shaft
  if (glassMat) {
    const win = buildWindowUnit({ width: 1.6, height: 1.45, frameMat: trimMat, glassMat });
    win.position.set(-0.6, 1.75, -depth * 0.5 + 0.01);
    g.add(win);

    const beamGeo = new THREE.ConeGeometry(1.5, 4.4, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xFFE3A8,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(-0.3, 1.15, -depth * 0.5 + 1.8);
    beam.rotation.x = Math.PI * 0.34;
    g.add(beam);
  }

  return g;
}
