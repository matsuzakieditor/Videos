import * as THREE from 'three';
import { createPRNG, randRange } from '../prng.js';
import { addInkEdges } from '../materials.js';

/**
 * Builds a stylized organic tree (5.5m - 8.5m tall) matching ref_03 & ref_05:
 * furrowed bark trunk + forked branches + 7 overlapping displaced foliage clusters.
 * NEVER a lollipop sphere-on-stick.
 */
export function buildStylizedTree({
  height = 6.5,
  barkMat,
  leafHex = '#4E8C34',
  seed = 901,
  castShadow = true,
} = {}) {
  const rng = createPRNG(seed);
  const g = new THREE.Group();

  const trunkH = height * 0.46;
  const trunkRBot = height * 0.062;
  const trunkRTop = height * 0.032;

  const trunkGeo = new THREE.CylinderGeometry(trunkRTop, trunkRBot, trunkH, 10);
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  addInkEdges(trunk, { thresholdAngle: 32, opacity: 0.65 });
  g.add(trunk);

  // Two angled structural limbs
  for (let b = 0; b < 2; b++) {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkRTop * 0.55, trunkRTop * 0.85, trunkH * 0.45, 7),
      barkMat
    );
    const sign = b === 0 ? -1 : 1;
    limb.position.set(sign * trunkRTop * 2.2, trunkH * 0.92, (b - 0.5) * 0.18);
    limb.rotation.z = -sign * 0.48;
    limb.castShadow = castShadow;
    g.add(limb);
  }

  // Multi-cluster organic foliage canopy
  const baseCol = new THREE.Color(leafHex);
  const clusterCount = 7;
  for (let i = 0; i < clusterCount; i++) {
    const angle = (i / (clusterCount - 1)) * Math.PI * 2 + rng() * 0.5;
    const isTop = i === 0;
    const rad = isTop ? height * 0.24 : randRange(rng, height * 0.16, height * 0.23);
    const geo = new THREE.IcosahedronGeometry(rad, 1);

    // Displace vertices slightly for organic silhouette
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const jitter = randRange(rng, 0.86, 1.14);
      pos.setXYZ(v, pos.getX(v) * jitter, pos.getY(v) * jitter * 0.85, pos.getZ(v) * jitter);
    }
    geo.computeVertexNormals();

    const shade = isTop ? 1.10 : randRange(rng, 0.84, 1.08);
    const mat = new THREE.MeshStandardMaterial({
      color: baseCol.clone().multiplyScalar(shade),
      roughness: 0.86,
      metalness: 0.0,
    });
    const puff = new THREE.Mesh(geo, mat);
    const spread = isTop ? 0 : randRange(rng, height * 0.11, height * 0.20);
    puff.position.set(
      Math.cos(angle) * spread,
      trunkH + (isTop ? height * 0.26 : randRange(rng, height * 0.08, height * 0.20)),
      Math.sin(angle) * spread
    );
    puff.castShadow = castShadow;
    puff.receiveShadow = true;
    addInkEdges(puff, { thresholdAngle: 34, opacity: 0.52 });
    g.add(puff);
  }

  return g;
}

/**
 * Instanced multi-blade 3D grass tufts matching ref_02, ref_03, ref_04.
 * Renders hundreds of crisp grass clusters in 1 draw call.
 */
export function buildGrassField({
  count = 450,
  area = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
  excludeFn = null,
  getGroundY = () => 0,
  baseHex = '#568C32',
  tipHex = '#88BD4C',
  seed = 950,
} = {}) {
  const rng = createPRNG(seed);

  // Build a 3-blade tuft geometry anchored at y = 0
  const bladeH = 0.34;
  const tuftGeo = new THREE.ConeGeometry(0.055, bladeH, 4);
  tuftGeo.translate(0, bladeH * 0.5, 0);

  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseHex).lerp(new THREE.Color(tipHex), 0.45),
    roughness: 0.88,
    metalness: 0.0,
  });

  const inst = new THREE.InstancedMesh(tuftGeo, mat, count);
  inst.receiveShadow = false;
  inst.castShadow = false;

  const dummy = new THREE.Object3D();
  const cBase = new THREE.Color(baseHex);
  const cTip = new THREE.Color(tipHex);
  const tmpCol = new THREE.Color();

  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < count * 6) {
    attempts++;
    const x = randRange(rng, area.minX, area.maxX);
    const z = randRange(rng, area.minZ, area.maxZ);
    if (excludeFn && excludeFn(x, z)) continue;

    const y = getGroundY(x, z);
    dummy.position.set(x, y - 0.01, z);
    dummy.rotation.set(randRange(rng, -0.18, 0.18), rng() * Math.PI * 2, randRange(rng, -0.18, 0.18));
    const s = randRange(rng, 0.7, 1.45);
    dummy.scale.set(s, s * randRange(rng, 0.85, 1.3), s);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);

    tmpCol.copy(cBase).lerp(cTip, rng());
    inst.setColorAt(placed, tmpCol);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}
