import * as THREE from 'three';
import { createPRNG, randRange } from './prng.js';

const _materialCache = new Map();

/**
 * Adds crisp dark ink edge accents matching the stylized 3D look in references/
 * (window frames, stone/wood edges, roofs, furniture, vehicles, rails).
 */
export function addInkEdges(mesh, { thresholdAngle = 28, color = 0x181412, opacity = 0.72 } = {}) {
  if (!mesh || !mesh.geometry) return mesh;
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lineMat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(edges, lineMat);
  lines.name = 'ink_edges';
  lines.renderOrder = 2;
  mesh.add(lines);
  return mesh;
}

/**
 * Generates a cached procedural PBR material triad (SRGB albedo + bumpMap + roughnessMap).
 * Runs once at startup (~15ms per material) for rich tactile surfaces without runtime slowdown.
 */
export function makePBRMaterial(key, drawFn, {
  repeat = [1, 1],
  bumpScale = 0.06,
  roughness = 1.0,
  metalness = 0.0,
  emissive = 0x000000,
  emissiveIntensity = 0.0,
  side = THREE.FrontSide,
} = {}) {
  const cacheKey = `${key}|${repeat[0]}x${repeat[1]}|${bumpScale}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}`;
  if (_materialCache.has(cacheKey)) return _materialCache.get(cacheKey);

  const size = 512;
  const cAlbedo = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cAlbedo.width = cBump.width = cRough.width = size;
  cAlbedo.height = cBump.height = cRough.height = size;

  drawFn(
    cAlbedo.getContext('2d'),
    cBump.getContext('2d'),
    cRough.getContext('2d'),
    size
  );

  const toTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const mat = new THREE.MeshStandardMaterial({
    map: toTex(cAlbedo, true),
    bumpMap: toTex(cBump, false),
    bumpScale,
    roughnessMap: toTex(cRough, false),
    roughness,
    metalness,
    emissive: new THREE.Color(emissive),
    emissiveIntensity,
    side,
  });

  _materialCache.set(cacheKey, mat);
  return mat;
}

function addGrainAndStrokes(ctxA, ctxB, ctxR, size, rng, {
  strokes = 420,
  strokeAlpha = 0.06,
  bumpDelta = 18,
  roughBase = 215,
  roughDelta = 24,
} = {}) {
  for (let i = 0; i < strokes; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = randRange(rng, 6, 42);
    const h = randRange(rng, 2, 12);
    const light = rng() > 0.5;
    ctxA.fillStyle = light ? `rgba(255,250,240,${strokeAlpha})` : `rgba(20,16,14,${strokeAlpha * 1.15})`;
    ctxA.fillRect(x, y, w, h);

    const bVal = clampByte(128 + (light ? bumpDelta : -bumpDelta));
    ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    ctxB.fillRect(x, y, w, h);

    const rVal = clampByte(roughBase + (light ? -roughDelta : roughDelta));
    ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    ctxR.fillRect(x, y, w, h);
  }
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Ready-to-use library of stylized PBR materials matching ref_01..ref_07.
 */
export function getMaterialLibrary() {
  return {
    // 1. Stucco / Plaster with warm/cool variation & bottom ground-contact AO gradient
    plaster: (hex = '#E5D5BE', repeat = [2, 2], seed = 101) =>
      makePBRMaterial(`plaster_${hex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        ctxA.fillStyle = hex;
        ctxA.fillRect(0, 0, size, size);
        ctxB.fillStyle = 'rgb(128,128,128)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(224,224,224)';
        ctxR.fillRect(0, 0, size, size);

        // Soft mottled plaster patches
        for (let i = 0; i < 65; i++) {
          const x = rng() * size;
          const y = rng() * size;
          const rad = randRange(rng, 24, 90);
          const g = ctxA.createRadialGradient(x, y, 2, x, y, rad);
          g.addColorStop(0, rng() > 0.5 ? 'rgba(255,248,235,0.08)' : 'rgba(45,35,28,0.07)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctxA.fillStyle = g;
          ctxA.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
        addGrainAndStrokes(ctxA, ctxB, ctxR, size, rng, { strokes: 520, strokeAlpha: 0.045, bumpDelta: 14 });

        // Subtle dark mortar hairline cracks
        ctxA.strokeStyle = 'rgba(26,20,18,0.22)';
        ctxB.strokeStyle = 'rgb(70,70,70)';
        ctxA.lineWidth = 1.5;
        ctxB.lineWidth = 2;
        for (let c = 0; c < 6; c++) {
          let cx = rng() * size;
          let cy = rng() * size;
          ctxA.beginPath();
          ctxB.beginPath();
          ctxA.moveTo(cx, cy);
          ctxB.moveTo(cx, cy);
          for (let s = 0; s < 5; s++) {
            cx += randRange(rng, -24, 24);
            cy += randRange(rng, 8, 28);
            ctxA.lineTo(cx, cy);
            ctxB.lineTo(cx, cy);
          }
          ctxA.stroke();
          ctxB.stroke();
        }
      }, { repeat, bumpScale: 0.045 }),

    // 2. Stone Blocks / Castle / Jail Bricks with dark ink-accented mortar (ref_04 & ref_06)
    stoneBlocks: (baseHex = '#A89F8E', mortarHex = '#23201E', repeat = [2, 2], seed = 202) =>
      makePBRMaterial(`stone_${baseHex}_${mortarHex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        ctxA.fillStyle = mortarHex;
        ctxA.fillRect(0, 0, size, size);
        ctxB.fillStyle = 'rgb(36,36,36)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(242,242,242)';
        ctxR.fillRect(0, 0, size, size);

        const base = new THREE.Color(baseHex);
        const rows = 8;
        const cols = 4;
        const rowH = size / rows;
        const colW = size / cols;
        const gap = 5;

        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (colW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * colW + offset + gap * 0.5;
            const y = r * rowH + gap * 0.5;
            const w = colW - gap;
            const h = rowH - gap;

            const shade = randRange(rng, 0.86, 1.12);
            const col = base.clone().multiplyScalar(shade);
            ctxA.fillStyle = `#${col.getHexString()}`;
            ctxA.fillRect(x, y, w, h);

            // Top-left bevel highlight & bottom-right shadow inside each block (ref_04 look)
            ctxA.fillStyle = 'rgba(255,250,240,0.16)';
            ctxA.fillRect(x, y, w, 3);
            ctxA.fillRect(x, y, 3, h);
            ctxA.fillStyle = 'rgba(18,16,14,0.22)';
            ctxA.fillRect(x, y + h - 3, w, 3);

            const bVal = clampByte(randRange(rng, 175, 225));
            ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
            ctxB.fillRect(x, y, w, h);

            const rVal = clampByte(randRange(rng, 185, 225));
            ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
            ctxR.fillRect(x, y, w, h);
          }
        }
        addGrainAndStrokes(ctxA, ctxB, ctxR, size, rng, { strokes: 360, strokeAlpha: 0.05, bumpDelta: 16 });
      }, { repeat, bumpScale: 0.095 }),

    // 3. Wood Planks with dark joints & flowing grain (ref_01 trim, ref_04 crate, ref_07 ties)
    woodPlanks: (baseHex = '#7C5338', repeat = [2, 2], seed = 303) =>
      makePBRMaterial(`wood_${baseHex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        const base = new THREE.Color(baseHex);
        const planks = 8;
        const pH = size / planks;

        for (let p = 0; p < planks; p++) {
          const y = p * pH;
          const col = base.clone().multiplyScalar(randRange(rng, 0.84, 1.14));
          ctxA.fillStyle = `#${col.getHexString()}`;
          ctxA.fillRect(0, y, size, pH);

          const bBase = clampByte(randRange(rng, 145, 195));
          ctxB.fillStyle = `rgb(${bBase},${bBase},${bBase})`;
          ctxB.fillRect(0, y, size, pH);

          const rBase = clampByte(randRange(rng, 130, 175));
          ctxR.fillStyle = `rgb(${rBase},${rBase},${rBase})`;
          ctxR.fillRect(0, y, size, pH);

          // Flowing wood grain fibers
          for (let g = 0; g < 16; g++) {
            const gy = y + randRange(rng, 3, pH - 3);
            ctxA.strokeStyle = rng() > 0.5 ? 'rgba(28,16,8,0.18)' : 'rgba(255,228,196,0.10)';
            ctxB.strokeStyle = 'rgb(115,115,115)';
            ctxA.lineWidth = randRange(rng, 1, 2.5);
            ctxB.lineWidth = 1.5;
            ctxA.beginPath();
            ctxB.beginPath();
            ctxA.moveTo(0, gy);
            ctxB.moveTo(0, gy);
            for (let x = 0; x <= size; x += 64) {
              const wy = gy + Math.sin(x * 0.02 + p * 1.7 + g) * 2.2;
              ctxA.lineTo(x, wy);
              ctxB.lineTo(x, wy);
            }
            ctxA.stroke();
            ctxB.stroke();
          }

          // Deep dark plank seam
          ctxA.fillStyle = '#1E140E';
          ctxA.fillRect(0, y, size, 3);
          ctxB.fillStyle = 'rgb(30,30,30)';
          ctxB.fillRect(0, y, size, 4);
        }
      }, { repeat, bumpScale: 0.065 }),

    // 4. Gravel / Pebble Ballast & Dirt Ground (ref_02, ref_03, ref_07)
    gravelDirt: (dirtHex = '#7C634E', pebbleHex = '#A89482', repeat = [4, 4], seed = 404) =>
      makePBRMaterial(`gravel_${dirtHex}_${pebbleHex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        ctxA.fillStyle = dirtHex;
        ctxA.fillRect(0, 0, size, size);
        ctxB.fillStyle = 'rgb(95,95,95)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(235,235,235)';
        ctxR.fillRect(0, 0, size, size);

        const pBase = new THREE.Color(pebbleHex);
        const dBase = new THREE.Color(dirtHex);
        // Rounded ink-rimmed pebbles matching ref_03 & ref_07
        for (let i = 0; i < 420; i++) {
          const x = rng() * size;
          const y = rng() * size;
          const rx = randRange(rng, 4, 14);
          const ry = rx * randRange(rng, 0.65, 1.0);
          const rot = rng() * Math.PI;
          const tint = (rng() > 0.35 ? pBase : dBase).clone().multiplyScalar(randRange(rng, 0.78, 1.24));

          ctxA.save();
          ctxA.translate(x, y);
          ctxA.rotate(rot);
          ctxA.fillStyle = `#${tint.getHexString()}`;
          ctxA.beginPath();
          ctxA.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctxA.fill();
          ctxA.strokeStyle = 'rgba(24,18,14,0.45)';
          ctxA.lineWidth = 1.4;
          ctxA.stroke();
          ctxA.restore();

          ctxB.save();
          ctxB.translate(x, y);
          ctxB.rotate(rot);
          const bVal = clampByte(randRange(rng, 165, 240));
          ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          ctxB.beginPath();
          ctxB.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctxB.fill();
          ctxB.restore();
        }
      }, { repeat, bumpScale: 0.11 }),

    // 5. Deep Furrowed Tree Bark (ref_03)
    treeBark: (barkHex = '#4E392C', repeat = [2, 3], seed = 505) =>
      makePBRMaterial(`bark_${barkHex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        ctxA.fillStyle = barkHex;
        ctxA.fillRect(0, 0, size, size);
        ctxB.fillStyle = 'rgb(120,120,120)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(238,238,238)';
        ctxR.fillRect(0, 0, size, size);

        for (let i = 0; i < 95; i++) {
          let x = rng() * size;
          ctxA.strokeStyle = rng() > 0.4 ? '#1E1510' : '#735744';
          ctxB.strokeStyle = rng() > 0.4 ? 'rgb(35,35,35)' : 'rgb(220,220,220)';
          ctxA.lineWidth = randRange(rng, 2, 6);
          ctxB.lineWidth = ctxA.lineWidth;
          ctxA.beginPath();
          ctxB.beginPath();
          ctxA.moveTo(x, 0);
          ctxB.moveTo(x, 0);
          for (let y = 0; y <= size; y += 32) {
            x += randRange(rng, -7, 7);
            ctxA.lineTo(x, y);
            ctxB.lineTo(x, y);
          }
          ctxA.stroke();
          ctxB.stroke();
        }
      }, { repeat, bumpScale: 0.12 }),

    // 6. Roof Shingles / Tiles (Spanish/cottage/city roofs)
    roofTiles: (tileHex = '#B8543B', repeat = [3, 3], seed = 606) =>
      makePBRMaterial(`roof_${tileHex}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        const base = new THREE.Color(tileHex);
        const rows = 10;
        const cols = 10;
        const rH = size / rows;
        const cW = size / cols;

        for (let r = 0; r < rows; r++) {
          const y = r * rH;
          const off = (r % 2) * (cW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * cW + off;
            const col = base.clone().multiplyScalar(randRange(rng, 0.85, 1.14));
            ctxA.fillStyle = `#${col.getHexString()}`;
            ctxA.fillRect(x, y, cW, rH);
            ctxA.strokeStyle = '#1E1410';
            ctxA.lineWidth = 2.2;
            ctxA.strokeRect(x, y, cW, rH);

            const bVal = clampByte(150 + (r % 2) * 20 + randRange(rng, -15, 25));
            ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
            ctxB.fillRect(x + 1, y + 1, cW - 2, rH - 2);

            ctxR.fillStyle = 'rgb(190,190,190)';
            ctxR.fillRect(x, y, cW, rH);
          }
        }
      }, { repeat, bumpScale: 0.095 }),

    // 7. Asphalt Road with Aggregate & Subtle Wear
    asphalt: (repeat = [3, 3], seed = 707) =>
      makePBRMaterial(`asphalt_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const rng = createPRNG(seed);
        ctxA.fillStyle = '#383C42';
        ctxA.fillRect(0, 0, size, size);
        ctxB.fillStyle = 'rgb(128,128,128)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(218,218,218)';
        ctxR.fillRect(0, 0, size, size);

        for (let i = 0; i < 2400; i++) {
          const x = rng() * size;
          const y = rng() * size;
          const v = clampByte(randRange(rng, 38, 86));
          ctxA.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctxA.fillRect(x, y, 2.5, 2.5);
          const b = clampByte(randRange(rng, 90, 175));
          ctxB.fillStyle = `rgb(${b},${b},${b})`;
          ctxB.fillRect(x, y, 2.5, 2.5);
        }
      }, { repeat, bumpScale: 0.065 }),

    // 8. Stylized Window Glass (Reflective sky gradient OR warm lit interior — NEVER flat cyan!)
    windowGlass: ({ warmLit = false, seed = 808 } = {}) =>
      makePBRMaterial(`glass_${warmLit}_${seed}`, (ctxA, ctxB, ctxR, size) => {
        const grad = ctxA.createLinearGradient(0, 0, size * 0.4, size);
        if (warmLit) {
          grad.addColorStop(0, '#FFE4A3');
          grad.addColorStop(0.55, '#F5B458');
          grad.addColorStop(1, '#9E5E28');
        } else {
          grad.addColorStop(0, '#6CA4D8');
          grad.addColorStop(0.45, '#355678');
          grad.addColorStop(1, '#1A2838');
        }
        ctxA.fillStyle = grad;
        ctxA.fillRect(0, 0, size, size);

        // Diagonal specular reflection streak
        ctxA.fillStyle = warmLit ? 'rgba(255,252,235,0.28)' : 'rgba(220,242,255,0.22)';
        ctxA.beginPath();
        ctxA.moveTo(size * 0.15, 0);
        ctxA.lineTo(size * 0.42, 0);
        ctxA.lineTo(size * 0.12, size);
        ctxA.lineTo(0, size);
        ctxA.closePath();
        ctxA.fill();

        ctxB.fillStyle = 'rgb(128,128,128)';
        ctxB.fillRect(0, 0, size, size);
        ctxR.fillStyle = 'rgb(28,28,28)';
        ctxR.fillRect(0, 0, size, size);
      }, {
        repeat: [1, 1],
        bumpScale: 0.0,
        roughness: 0.14,
        metalness: 0.18,
        emissive: warmLit ? 0xFFB84D : 0x000000,
        emissiveIntensity: warmLit ? 0.55 : 0.0,
      }),
  };
}
