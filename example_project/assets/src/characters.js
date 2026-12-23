import * as THREE from 'three';
import { clamp } from './prng.js';

// Exact 512x640 physical canvas paired with 0.5 scale over 1024x1280 logical space
// Guarantees razor-sharp outlines, 4x faster WebGL upload, and exact bottom-sole grounding.
export const CHAR_CANVAS_W = 512;
export const CHAR_CANVAS_H = 640;
export const ADULT_HEIGHT_M = 1.70;
export const ADULT_WIDTH_M = 1.36;

/**
 * 2-bone analytical IK solver in 2D (Y points downward).
 */
function solve2Bone(ax, ay, tx, ty, l1, l2, bendSign = 1) {
  const dx = tx - ax;
  const dy = ty - ay;
  const maxReach = (l1 + l2) * 0.985;
  const minReach = Math.abs(l1 - l2) + 2;
  const dist = clamp(Math.hypot(dx, dy), minReach, maxReach);
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);

  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA)) * bendSign;

  const px = -uy;
  const py = ux;
  return {
    jx: ax + (ux * cosA + px * sinA) * l1,
    jy: ay + (uy * cosA + py * sinA) * l1,
    ex: ax + ux * dist,
    ey: ay + uy * dist,
  };
}

/**
 * Creates a bottom-pivoted cylindrical Y-billboard character rig matching ref_01..ref_07.
 */
export function createCharacterEntity(spec) {
  const heightM = spec.heightM || ADULT_HEIGHT_M;
  const widthM = heightM * (CHAR_CANVAS_W / CHAR_CANVAS_H);

  const canvas = document.createElement('canvas');
  canvas.width = CHAR_CANVAS_W;
  canvas.height = CHAR_CANVAS_H;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  // Pivot strictly at y = 0 (sole of the feet)
  const geo = new THREE.PlaneGeometry(widthM, heightM);
  geo.translate(0, heightM * 0.5, 0);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;

  // Soft oval contact shadow anchored at groundY + 0.015
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d');
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(14,12,10,0.52)');
  sGrad.addColorStop(0.65, 'rgba(14,12,10,0.22)');
  sGrad.addColorStop(1, 'rgba(14,12,10,0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(widthM * 0.72, widthM * 0.44),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.renderOrder = 1;

  return {
    id: spec.id,
    spec,
    canvas,
    ctx,
    tex,
    mesh,
    shadowDisc,
    lastSig: '',
  };
}

/**
 * Updates character world position using cylindrical Y-axis-only billboarding (NEVER full lookAt).
 */
/**
 * Computes screen-space walk direction (+1 right, -1 left) from world velocity (vx, vz)
 * relative to camera right vector — guarantees ZERO moonwalking from any camera angle.
 */
export function computeWalkDir(vx, vz, camera, fallbackDir = 1) {
  if (Math.hypot(vx, vz) < 1e-4) return Math.sign(fallbackDir || 1);
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
  fwd.normalize();
  // camRight = cross(camForward, worldUp(0,1,0)) = (-fwd.z, 0, fwd.x)
  const rightX = -fwd.z;
  const rightZ = fwd.x;
  const dot = vx * rightX + vz * rightZ;
  if (Math.abs(dot) < 1e-4) return Math.sign(fallbackDir || 1);
  return dot >= 0 ? 1 : -1;
}

export function placeCharacter(entity, camera, { x, groundY, z, bounceY = 0 }) {
  entity.mesh.position.set(x, groundY + Math.max(0, bounceY), z);
  const yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
  entity.mesh.rotation.set(0, yaw, 0);

  entity.shadowDisc.position.set(x, groundY + 0.015, z);
  const fade = clamp(1 - bounceY * 1.8, 0.45, 1.0);
  entity.shadowDisc.material.opacity = fade;
}

/**
 * Draws the articulated 2.5D character rig in logical 1024x1280 space (scaled 0.5x onto 512x640).
 * Replicates thick #181412 ink outlines, 2.5D rim/shadow gradients, glossy hair highlights,
 * patterned outfits (stripes, overalls, buttons, badges, hats), and 2-bone IK limbs.
 */
export function drawCharacterRig(entity, state, t) {
  const { ctx, tex, spec } = entity;
  const action = state.action || 'idle';
  const facing = state.facing || 'threeQuarter'; // 'front' | 'threeQuarter' | 'side'
  const expr = state.expression || 'neutral';
  const speaking = Boolean(state.speaking);
  const moveDir = Math.sign(state.dir || 1);
  const dir = facing === 'front' ? 0.15 : moveDir;

  ctx.save();
  ctx.clearRect(0, 0, CHAR_CANVAS_W, CHAR_CANVAS_H);
  ctx.scale(0.5, 0.5); // Logical space: 1024 x 1280

  const ink = '#181412';
  const cx = 512;
  const footBaseY = 1268; // Locked to bottom baseline (1268 * 0.5 = 634, 6px above 640)

  const stridePhase = state.stridePhase ?? (t * (action === 'run' ? 11.5 : 6.8));
  const isMoving = action === 'walk' || action === 'run';
  const isKneel = action === 'kneel';
  const leanAngle = isMoving ? moveDir * (action === 'run' ? 0.24 : 0.13) : (isKneel ? moveDir * 0.20 : 0.02 * Math.sin(t * 2.2));
  const bobY = isMoving ? -Math.abs(Math.sin(stridePhase)) * (action === 'run' ? 22 : 11) : Math.sin(t * 2.4) * 3;

  const torsoW = 248;
  const torsoH = 315;
  const headR = 186;
  const hipY = isKneel ? footBaseY - 165 : (footBaseY - 288 + bobY);
  const torsoCenterY = hipY - torsoH * 0.44;
  const headCenterY = hipY - torsoH - headR * 0.68;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- 1. LEGS (2-Bone IK with forward knee bend & flat L-shaped shoes) ---
  const thighL = 148;
  const shinL = 148;
  const hipSpread = facing === 'front' ? 54 : 34;

  const drawLeg = (sideSign, phaseOffset) => {
    const hx = cx + sideSign * hipSpread + Math.sin(leanAngle) * 18;
    const hy = hipY - 12;
    let fx = hx + sideSign * (facing === 'front' ? 14 : 6);
    let fy = footBaseY;
    let kneeBend = facing === 'front' ? sideSign : -Math.sign(dir || 1);

    if (isMoving) {
      const s = Math.sin(stridePhase + phaseOffset);
      const lift = Math.max(0, Math.cos(stridePhase + phaseOffset)) * (action === 'run' ? 68 : 38);
      // ANTI-MOONWALK: lifted foot (cos > 0) swings forward (+moveDir), planted foot (cos <= 0) pushes back (-moveDir)
      fx = cx + moveDir * s * (action === 'run' ? 135 : 92);
      fy = footBaseY - lift;
      kneeBend = -moveDir;
    } else if (isKneel) {
      if (sideSign < 0) {
        fx = cx - moveDir * 115;
        fy = footBaseY - 6;
      } else {
        fx = cx + moveDir * 95;
        fy = footBaseY;
      }
      kneeBend = -moveDir;
    }

    const ik = solve2Bone(hx, hy, fx, fy, thighL, shinL, kneeBend);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(ik.jx, ik.jy);
    ctx.lineTo(ik.ex, ik.ey);
    // Flat L-shaped cartoon foot
    const footDir = isMoving ? moveDir : (facing === 'front' ? sideSign : moveDir);
    ctx.lineTo(ik.ex + footDir * 44, ik.ey);
    ctx.stroke();
  };

  drawLeg(-1, 0);
  drawLeg(1, Math.PI);

  // --- 2. CAPSULE / PILL TORSO WITH 2.5D SHADING & COSTUME DETAILS ---
  ctx.save();
  ctx.translate(cx, torsoCenterY);
  ctx.rotate(leanAngle);

  const tx = -torsoW * 0.5;
  const ty = -torsoH * 0.5;
  const tr = torsoW * 0.48;

  ctx.beginPath();
  ctx.roundRect(tx, ty, torsoW, torsoH, tr);
  ctx.save();
  ctx.clip();

  // Base shirt color
  ctx.fillStyle = spec.shirtColor || '#F2C938';
  ctx.fillRect(tx, ty, torsoW, torsoH);

  // Optional vertical stripes (ref_02) or denim overalls (ref_05) or vest
  if (spec.shirtPattern === 'stripes') {
    ctx.fillStyle = spec.stripeColor || 'rgba(20,70,45,0.28)';
    for (let sx = tx; sx < tx + torsoW; sx += 26) {
      ctx.fillRect(sx, ty, 11, torsoH);
    }
  } else if (spec.shirtPattern === 'overalls') {
    ctx.fillStyle = spec.overallsColor || '#4872A8';
    ctx.fillRect(tx, ty + torsoH * 0.34, torsoW, torsoH * 0.66);
    ctx.fillRect(tx + 36, ty + 16, 28, torsoH * 0.36);
    ctx.fillRect(tx + torsoW - 64, ty + 16, 28, torsoH * 0.36);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(tx + 34, ty + torsoH * 0.34, torsoW - 68, torsoH * 0.34);
  }

  // Collar & buttons
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.arc(0, ty + 38, 9, 0, Math.PI * 2);
  ctx.arc(0, ty + 68, 9, 0, Math.PI * 2);
  ctx.fill();

  // Optional belt (ref_02, ref_04, ref_06)
  if (spec.beltColor) {
    ctx.fillStyle = spec.beltColor;
    ctx.fillRect(tx, ty + torsoH * 0.72, torsoW, 28);
    ctx.fillStyle = '#F5C842';
    ctx.fillRect(-18, ty + torsoH * 0.72 - 2, 36, 32);
  }

  // 2.5D Inner shading: soft shadow on right + warm rim highlight on left
  const tShade = ctx.createLinearGradient(tx, 0, tx + torsoW, 0);
  tShade.addColorStop(0, 'rgba(255,252,235,0.34)');
  tShade.addColorStop(0.16, 'rgba(255,255,255,0)');
  tShade.addColorStop(0.75, 'rgba(20,16,14,0)');
  tShade.addColorStop(1, 'rgba(20,16,14,0.28)');
  ctx.fillStyle = tShade;
  ctx.fillRect(tx, ty, torsoW, torsoH);
  ctx.restore();

  // Bold outer ink outline
  ctx.strokeStyle = ink;
  ctx.lineWidth = 24;
  ctx.stroke();
  ctx.restore();

  // --- 3. LARGE ROUND HEAD SEATED DIRECTLY ON TORSO (NO NECK) ---
  const hx = cx + Math.sin(leanAngle) * (torsoH * 0.45);
  const hy = headCenterY;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(leanAngle * 0.45);

  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(-headR, -headR, headR * 2, headR * 2);

  // 2.5D spherical shading on head
  const hShade = ctx.createRadialGradient(-headR * 0.35, -headR * 0.35, 20, 0, 0, headR * 1.15);
  hShade.addColorStop(0, 'rgba(255,255,255,0)');
  hShade.addColorStop(0.72, 'rgba(235,228,218,0.18)');
  hShade.addColorStop(1, 'rgba(40,32,28,0.26)');
  ctx.fillStyle = hShade;
  ctx.fillRect(-headR, -headR, headR * 2, headR * 2);

  // Hair cap with glossy highlight matching ref_01..ref_07
  if (spec.hairColor) {
    ctx.fillStyle = spec.hairColor;
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.68, headR * 0.96, headR * 0.56, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,220,0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-18, -headR * 0.64, headR * 0.65, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.92, -headR * 0.52);
    ctx.quadraticCurveTo(0, -headR * 0.78, headR * 0.92, -headR * 0.52);
    ctx.stroke();
  }
  ctx.restore();

  // Thick head ink outline
  ctx.strokeStyle = ink;
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.stroke();

  // Optional Cap / Hat (ref_03, ref_05, ref_06, ref_07)
  if (spec.hatColor) {
    ctx.fillStyle = spec.hatColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.78, headR * 0.88, headR * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Visor brim
    const brimDir = facing === 'front' ? 0.2 : Math.sign(dir || 1);
    ctx.beginPath();
    ctx.ellipse(brimDir * headR * 0.58, -headR * 0.72, headR * 0.65, 22, brimDir * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Facial features shifted gently with facing direction
  const fxOff = facing === 'front' ? 0 : Math.sign(dir || 1) * 44;
  const blink = Math.sin(t * 3.1) > 0.97;

  // Eyebrows
  ctx.strokeStyle = ink;
  ctx.lineWidth = 14;
  const browTilt = expr === 'angry' ? 14 : (expr === 'worried' ? -12 : 0);
  ctx.beginPath();
  ctx.moveTo(fxOff - 68, -38 - browTilt);
  ctx.lineTo(fxOff - 22, -46 + browTilt);
  ctx.moveTo(fxOff + 22, -46 + browTilt);
  ctx.lineTo(fxOff + 68, -38 - browTilt);
  ctx.stroke();

  // Eyes
  if (expr === 'happy' || blink) {
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(fxOff - 44, -8, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fxOff + 44, -8, 20, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(fxOff - 42, -8, 15, 0, Math.PI * 2);
    ctx.arc(fxOff + 42, -8, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth (lip-synced vowel modulation when speaking)
  const talkOpen = speaking ? (0.35 + 0.65 * Math.abs(Math.sin(t * 16.5))) : 0;
  ctx.fillStyle = '#3B1518';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 12;
  if (speaking || expr === 'shock' || expr === 'happy') {
    const mw = expr === 'shock' ? 32 : 42;
    const mh = speaking ? 14 + talkOpen * 26 : (expr === 'shock' ? 36 : 24);
    ctx.beginPath();
    ctx.ellipse(fxOff, 58, mw, mh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(fxOff, 52, 34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // --- 4. 2-BONE ARTICULATED ARMS WITH NATURAL BACKWARD ELBOW BEND ---
  const armUpper = 118;
  const armFore = 114;
  const drawArm = (sideSign, phaseOffset) => {
    const sx = cx + sideSign * (torsoW * 0.44) + Math.sin(leanAngle) * 45;
    const sy = torsoCenterY - torsoH * 0.24;
    let tx = sx + sideSign * 36;
    let ty = sy + 188;
    let bendSign = Math.sign(dir || 1);

    if (action === 'akimbo') {
      tx = cx + sideSign * (torsoW * 0.46);
      ty = torsoCenterY + torsoH * 0.16;
      bendSign = sideSign; // Elbows point outward on hips (ref_01)
    } else if (isMoving) {
      const swing = Math.sin(stridePhase + phaseOffset) * (action === 'run' ? 95 : 62);
      tx = sx + moveDir * swing;
      ty = sy + 168 - Math.abs(swing) * 0.22;
      bendSign = moveDir;
    } else if (action === 'gesture' || action === 'holdProp') {
      const isLead = Math.sign(sideSign) === Math.sign(dir || 1);
      if (isLead || action === 'holdProp') {
        tx = cx + (dir || 1) * 145;
        ty = sy + 72 + Math.sin(t * 6) * 12;
      } else {
        tx = sx + sideSign * 26;
        ty = sy + 185;
      }
      bendSign = Math.sign(dir || 1);
    }

    const ik = solve2Bone(sx, sy, tx, ty, armUpper, armFore, bendSign);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ik.jx, ik.jy);
    ctx.lineTo(ik.ex, ik.ey);
    ctx.stroke();

    // Solid dark round cartoon hand
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(ik.ex, ik.ey, 22, 0, Math.PI * 2);
    ctx.fill();
  };

  drawArm(-1, Math.PI);
  drawArm(1, 0);

  ctx.restore();
  tex.needsUpdate = true;
}
