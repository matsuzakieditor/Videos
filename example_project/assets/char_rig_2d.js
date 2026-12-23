/**
 * Articulated 2D Pill-Body Stick-Limb Character Rig for 3D-2D Billboard Worlds
 * Matches 3D-2D/why-story-shorts-hyperframes/references/ref_01..07.png AND FAST_RENDER_GUIDE.md:
 * - Offscreen 512x640 canvas with ctx.scale(0.5, 0.5) -> logical 1024x1280 space (4x faster GPU upload!)
 * - Thick uniform ink outline (#1A1412), cream-white round head (#FFFDF9) seated directly on pill torso (no skinny neck!)
 * - 2.5D soft inner shading + subtle rim highlight
 * - Verified 2-bone IK limbs: knees bend FORWARD (-dir), elbows bend BACKWARD (+dir), zero X-crossing
 * - Foot sole strictly pinned to footBaselineY = 1270 + bottom-pivot Three.js plane (y=0 IS sole -> ZERO floating!)
 */

import * as THREE from 'three';

const CANVAS_W = 512;
const CANVAS_H = 640;
const LOGICAL_W = 1024;
const LOGICAL_H = 1280;
const FOOT_BASE_Y = 1268;
const INK = '#1A1412';

function solve2Bone(x0, y0, tx, ty, l1, l2, bendSign) {
  const dx = tx - x0;
  const dy = ty - y0;
  const rawDist = Math.hypot(dx, dy);
  const minD = Math.abs(l1 - l2) + 0.5;
  const maxD = l1 + l2 - 0.5;
  const dist = Math.max(minD, Math.min(maxD, rawDist));
  const ux = rawDist < 1e-4 ? 0 : dx / rawDist;
  const uy = rawDist < 1e-4 ? 1 : dy / rawDist;
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  // Perpendicular to (ux, uy) in +Y-down Canvas 2D: (-uy, ux) points LEFT when hanging down; (+uy, -ux) points RIGHT
  const px = -uy * bendSign;
  const py = ux * bendSign;
  return {
    jx: x0 + ux * a + px * h,
    jy: y0 + uy * a + py * h,
    ex: x0 + ux * dist,
    ey: y0 + uy * dist,
  };
}

export function drawStickLimb(ctx, x0, y0, jx, jy, ex, ey, width, endFootDir = 0, handRadius = 0) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(jx, jy);
  ctx.lineTo(ex, ey);
  if (endFootDir !== 0) {
    ctx.lineTo(ex + endFootDir * 44, ey);
  }
  ctx.stroke();

  if (handRadius > 0) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex, ey, handRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCharacterRig(ctx, spec, state, t) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // Logical 1024x1280 space drawn onto 512x640 canvas (4x faster WebGL texImage2D!)
  ctx.scale(0.5, 0.5);

  const action = state.action || 'idle';
  const emotion = state.emotion || 'neutral';
  const dir = state.dir ?? 1; // +1 facing right, -1 facing left
  const facing = state.facing || 'threeQuarter'; // 'front' | 'threeQuarter' | 'side'
  const stridePhase = state.stridePhase || 0;
  const redEyes = Boolean(state.redEyes);
  const crying = Boolean(state.crying);
  const prop = state.prop || null; // 'rod' | 'key' | null
  const seed = spec.seed || 1;

  // Deterministic blink
  const bp = 3.2 + (seed % 1.3);
  const bl = ((t + seed * 1.7) % bp + bp) % bp;
  const blink = bl < 0.13 ? Math.sin((bl / 0.13) * Math.PI) : 0;

  // Center X
  const cx = LOGICAL_W * 0.5;
  const headR = 172;
  const torsoW = 248;
  const torsoH = 315;
  const thighLen = 152;
  const shinLen = 150;
  const upperArmLen = 132;
  const forearmLen = 128;
  const limbW = 30;
  const handR = 25;

  // Hip position & torso tilt based on action
  let hipX = cx;
  let hipY = FOOT_BASE_Y - 291; // Nearly extended standing (avoids X-knees!)
  let torsoTilt = 0;

  let footLX = cx - 64;
  let footLY = FOOT_BASE_Y;
  let footRX = cx + 64;
  let footRY = FOOT_BASE_Y;
  let footDirL = facing === 'front' ? -0.75 : dir;
  let footDirR = facing === 'front' ? 0.75 : dir;

  if (action === 'walk') {
    const moveDir = Math.sign(dir || 1);
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    const stride = 86;
    const lift = 42;
    // ANTI-MOONWALK PHYSICS:
    // Lifted foot (cos > 0) MUST swing FORWARD (+moveDir);
    // Planted foot (cos <= 0) MUST push BACKWARD (-moveDir) relative to torso.
    footLX = cx - 22 * moveDir + moveDir * s * stride;
    footLY = FOOT_BASE_Y - Math.max(0, c) * lift;
    footRX = cx + 22 * moveDir - moveDir * s * stride;
    footRY = FOOT_BASE_Y - Math.max(0, -c) * lift;
    hipY = FOOT_BASE_Y - 284 - Math.abs(s) * 14;
    torsoTilt = moveDir * 0.08;
    footDirL = moveDir;
    footDirR = moveDir;
  } else if (action === 'sit') {
    hipY = FOOT_BASE_Y - 195;
    torsoTilt = dir * 0.05;
    footLX = cx + dir * 92;
    footLY = FOOT_BASE_Y;
    footRX = cx + dir * 148;
    footRY = FOOT_BASE_Y;
    footDirL = dir;
    footDirR = dir;
  } else if (action === 'hug') {
    hipY = FOOT_BASE_Y - 286;
    torsoTilt = dir * 0.14;
    footLX = cx - 55;
    footRX = cx + 55;
  } else if (action === 'cry') {
    hipY = FOOT_BASE_Y - 284 + Math.sin(t * 7.5) * 4;
    torsoTilt = dir * 0.10;
  } else {
    // Natural breathing idle
    hipY = FOOT_BASE_Y - 291 + Math.sin(t * 2.4 + seed) * 3;
    torsoTilt = Math.sin(t * 1.4 + seed) * 0.015;
  }

  // Compute shoulders & head from torso pivot (hip)
  const torsoTopX = hipX + Math.sin(torsoTilt) * torsoH;
  const torsoTopY = hipY - Math.cos(torsoTilt) * torsoH;
  const shY = torsoTopY + 72;
  const shLX = torsoTopX - 96;
  const shRX = torsoTopX + 96;

  // Knee bend signs (knee bends FORWARD -> -moveDir when walking/side; +1/-1 outward when idle front!)
  const moveDirSign = Math.sign(dir || 1);
  const kneeBendL = (action !== 'walk' && facing === 'front') ? 1 : -moveDirSign;
  const kneeBendR = (action !== 'walk' && facing === 'front') ? -1 : -moveDirSign;

  const legL = solve2Bone(hipX - 42, hipY - 14, footLX, footLY, thighLen, shinLen, kneeBendL);
  const legR = solve2Bone(hipX + 42, hipY - 14, footRX, footRY, thighLen, shinLen, kneeBendR);

  // Hand targets & elbow bend signs (FAST_RENDER_GUIDE.md: elbows bend BACKWARD = +dir!)
  let handLX = shLX - 42;
  let handLY = shY + 206;
  let handRX = shRX + 42;
  let handRY = shY + 206;
  let elbowBendL = facing === 'front' ? 1 : dir;
  let elbowBendR = facing === 'front' ? -1 : dir;

  if (action === 'walk') {
    const moveDir = Math.sign(dir || 1);
    // Contra-lateral arm swing: left arm swings backward (-moveDir) when left leg steps forward (+moveDir)
    const sw = Math.sin(stridePhase) * 86 * moveDir;
    handLX = shLX - sw;
    handLY = shY + 195 - Math.abs(sw) * 0.18;
    handRX = shRX + sw;
    handRY = shY + 195 - Math.abs(sw) * 0.18;
    elbowBendL = moveDir;
    elbowBendR = moveDir;
  } else if (action === 'akimbo') {
    handLX = hipX - 118;
    handLY = hipY - 35;
    handRX = hipX + 118;
    handRY = hipY - 35;
    elbowBendL = 1;
    elbowBendR = -1;
  } else if (action === 'point') {
    if (dir > 0) {
      handRX = shRX + 218;
      handRY = shY + 14 + Math.sin(t * 6) * 8;
      handLX = shLX - 26;
      handLY = shY + 202;
    } else {
      handLX = shLX - 218;
      handLY = shY + 14 + Math.sin(t * 6) * 8;
      handRX = shRX + 26;
      handRY = shY + 202;
    }
  } else if (action === 'fish' || action === 'sit') {
    // Holding fishing rod forward or relaxed seated hands
    if (prop === 'rod') {
      handRX = shRX + dir * 135;
      handRY = shY + 60 + Math.sin(t * 2.2) * 8;
      handLX = shLX + dir * 105;
      handLY = shY + 85 + Math.sin(t * 2.2) * 6;
    } else {
      handLX = shLX + dir * 35;
      handLY = hipY - 12;
      handRX = shRX + dir * 55;
      handRY = hipY - 16;
    }
  } else if (action === 'hug') {
    handLX = shLX + dir * 175;
    handLY = shY + 45;
    handRX = shRX + dir * 190;
    handRY = shY + 25;
  } else if (action === 'cry') {
    // Hands raised toward face
    handLX = torsoTopX - 75;
    handLY = torsoTopY - 82;
    handRX = torsoTopX + 75;
    handRY = torsoTopY - 82;
    elbowBendL = 1;
    elbowBendR = -1;
  } else if (action === 'holdKey') {
    handRX = shRX + dir * 165;
    handRY = shY + 25;
    handLX = shLX - 25;
    handLY = shY + 204;
  } else if (action === 'talk') {
    const g = Math.sin(t * 6.5) * 24;
    if (dir > 0) {
      handRX = shRX + 135 + g;
      handRY = shY + 75 - Math.abs(g) * 0.6;
    } else {
      handLX = shLX - 135 - g;
      handLY = shY + 75 - Math.abs(g) * 0.6;
    }
  } else if (action === 'drive') {
    handLX = shLX + dir * 155;
    handLY = shY + 35 + Math.sin(t * 3.0) * 14;
    handRX = shRX + dir * 145;
    handRY = shY + 60 - Math.sin(t * 3.0) * 14;
  }

  const armL = solve2Bone(shLX, shY, handLX, handLY, upperArmLen, forearmLen, elbowBendL);
  const armR = solve2Bone(shRX, shY, handRX, handRY, upperArmLen, forearmLen, elbowBendR);

  // --- LAYER 1: BACK ARM & BACK LEG ---
  const backArm = dir > 0 ? armL : armR;
  const frontArm = dir > 0 ? armR : armL;
  const backLeg = dir > 0 ? legL : legR;
  const frontLeg = dir > 0 ? legR : legL;
  const backSh = dir > 0 ? [shLX, shY] : [shRX, shY];
  const frontSh = dir > 0 ? [shRX, shY] : [shLX, shY];
  const backHip = dir > 0 ? [hipX - 42, hipY - 14] : [hipX + 42, hipY - 14];
  const frontHip = dir > 0 ? [hipX + 42, hipY - 14] : [hipX - 42, hipY - 14];

  drawStickLimb(ctx, backSh[0], backSh[1], backArm.jx, backArm.jy, backArm.ex, backArm.ey, limbW, 0, handR);
  drawStickLimb(ctx, backHip[0], backHip[1], backLeg.jx, backLeg.jy, backLeg.ex, backLeg.ey, limbW, dir > 0 ? footDirL : footDirR, 0);
  drawStickLimb(ctx, frontHip[0], frontHip[1], frontLeg.jx, frontLeg.jy, frontLeg.ex, frontLeg.ey, limbW, dir > 0 ? footDirR : footDirL, 0);

  // --- LAYER 2: CAPSULE / PILL TORSO WITH 2.5D SHADING & COSTUME DETAILS ---
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(torsoTilt);

  const pillPath = new Path2D();
  pillPath.roundRect(-torsoW * 0.5, -torsoH, torsoW, torsoH + 18, 118);
  ctx.fillStyle = spec.shirt || '#E8C547';
  ctx.fill(pillPath);

  ctx.save();
  ctx.clip(pillPath);

  // Optional plaid/stripes shirt pattern (Dad's warm flannel!)
  if (spec.pattern === 'plaid') {
    ctx.fillStyle = 'rgba(70, 22, 18, 0.22)';
    for (let sx = -torsoW; sx <= torsoW; sx += 44) ctx.fillRect(sx, -torsoH, 16, torsoH + 30);
    for (let sy = -torsoH; sy <= 40; sy += 44) ctx.fillRect(-torsoW, sy, torsoW * 2, 16);
  } else if (spec.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    for (let sy = -torsoH; sy <= 40; sy += 36) ctx.fillRect(-torsoW, sy, torsoW * 2, 14);
  }

  // 2.5D Soft Inner Shading (matches reference frames!)
  const shadeGrad = ctx.createLinearGradient(-torsoW * 0.5, 0, torsoW * 0.5, 0);
  shadeGrad.addColorStop(0, 'rgba(20, 14, 10, 0.26)');
  shadeGrad.addColorStop(0.28, 'rgba(20, 14, 10, 0.0)');
  shadeGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.0)');
  shadeGrad.addColorStop(1, 'rgba(255, 255, 245, 0.24)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(-torsoW * 0.6, -torsoH - 20, torsoW * 1.2, torsoH + 60);

  // Belt & shirt collar/buttons
  ctx.fillStyle = spec.belt || '#3C2A21';
  ctx.fillRect(-torsoW * 0.6, -42, torsoW * 1.2, 34);
  ctx.fillStyle = '#F2C94C';
  ctx.fillRect(dir * 16 - 18, -38, 36, 26);

  // Shirt buttons
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(dir * 18, -torsoH + 78 + i * 54, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Thick ink outline around pill torso
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  ctx.stroke(pillPath);
  ctx.restore();

  // --- LAYER 3: LARGE ROUND CREAM-WHITE HEAD SEATED DIRECTLY ON TORSO (NO SKINNY NECK!) ---
  const headX = torsoTopX;
  const headY = torsoTopY - headR * 0.72;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(torsoTilt * 0.65);

  const headPath = new Path2D();
  headPath.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill(headPath);

  ctx.save();
  ctx.clip(headPath);
  // Subtle 2.5D spherical inner shade
  const hShade = ctx.createRadialGradient(dir * 45, -45, 35, 0, 0, headR * 1.15);
  hShade.addColorStop(0, 'rgba(255, 255, 255, 0)');
  hShade.addColorStop(0.70, 'rgba(220, 205, 190, 0.14)');
  hShade.addColorStop(1, 'rgba(130, 108, 92, 0.34)');
  ctx.fillStyle = hShade;
  ctx.fillRect(-headR, -headR, headR * 2, headR * 2);

  // Hair inside head clip (style matching reference frames)
  ctx.fillStyle = spec.hair || '#4B3222';
  ctx.beginPath();
  ctx.moveTo(-headR * 1.1, -headR * 1.1);
  ctx.lineTo(headR * 1.1, -headR * 1.1);
  ctx.lineTo(headR * 1.1, -headR * 0.25);
  ctx.quadraticCurveTo(headR * 0.45, -headR * 0.58, 0, -headR * 0.50);
  ctx.quadraticCurveTo(-headR * 0.55, -headR * 0.44, -headR * 1.1, -headR * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.restore();

  // Optional kid cap
  if (spec.hat === 'cap') {
    ctx.fillStyle = '#3B82C4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.35, headR * 0.92, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-headR * 0.9, -headR * 0.35);
    ctx.lineTo(dir * headR * 1.25, -headR * 0.35);
    ctx.lineWidth = 20;
    ctx.stroke();
  }

  // Thick ink head outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  ctx.stroke(headPath);

  // --- EXPRESSIVE FACE (shifted slightly toward facing dir for 3/4 charm!) ---
  const fx = facing === 'front' ? 0 : dir * 32;
  const eyeY = -6;
  const eyeGap = 54;
  const lEx = fx - eyeGap;
  const rEx = fx + eyeGap;

  // Soft cheek blush (or tearful red eyes!)
  if (redEyes || crying) {
    ctx.fillStyle = 'rgba(235, 95, 95, 0.42)';
    ctx.beginPath();
    ctx.ellipse(lEx, eyeY + 14, 28, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(rEx, eyeY + 14, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (emotion === 'happy' || emotion === 'warm') {
    ctx.fillStyle = 'rgba(242, 138, 138, 0.36)';
    ctx.beginPath();
    ctx.ellipse(lEx - 18, eyeY + 40, 26, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(rEx + 18, eyeY + 40, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  if (blink > 0.6 || emotion === 'happy' || emotion === 'warm') {
    for (const ex of [lEx, rEx]) {
      ctx.beginPath();
      if (emotion === 'happy' || emotion === 'warm') {
        ctx.arc(ex, eyeY + 10, 22, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(ex - 20, eyeY);
        ctx.lineTo(ex + 20, eyeY);
      }
      ctx.stroke();
    }
  } else {
    for (const ex of [lEx, rEx]) {
      const r = emotion === 'surprised' ? 20 : 16;
      ctx.beginPath();
      ctx.arc(ex, eyeY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, eyeY - 5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
    }
  }

  // Tears streaming when crying
  if (crying) {
    ctx.fillStyle = '#70C8FF';
    const ty = ((t * 95) % 45);
    for (const ex of [lEx, rEx]) {
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 34 + ty, 8, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Thick Expressive Eyebrows
  ctx.lineWidth = 16;
  ctx.strokeStyle = INK;
  const browY = eyeY - 46;
  const lTilt = emotion === 'sad' || emotion === 'worried' ? -0.35 : emotion === 'warm' ? -0.15 : 0.06;
  const rTilt = -lTilt;
  for (const [bx, tilt] of [[lEx, lTilt], [rEx, rTilt]]) {
    ctx.save();
    ctx.translate(bx, browY);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Optional Dad Mustache
  if (spec.mustache) {
    ctx.fillStyle = spec.hair || '#4B3222';
    ctx.beginPath();
    ctx.ellipse(fx, eyeY + 52, 46, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  // Mouth
  const my = eyeY + 72;
  ctx.lineWidth = 13;
  ctx.strokeStyle = INK;
  if (emotion === 'happy' || emotion === 'warm') {
    ctx.beginPath();
    ctx.arc(fx, my - 12, 32, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (emotion === 'sad' || emotion === 'worried') {
    ctx.beginPath();
    ctx.arc(fx, my + 24, 28, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  } else if (emotion === 'surprised') {
    ctx.fillStyle = '#5E1E24';
    ctx.beginPath();
    ctx.ellipse(fx, my + 4, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Calm / neutral gentle mouth
    ctx.beginPath();
    ctx.moveTo(fx - 26, my);
    ctx.quadraticCurveTo(fx, my + 12, fx + 26, my);
    ctx.stroke();
  }
  ctx.restore();

  // --- LAYER 4: FRONT ARM + OPTIONAL HELD PROPS ---
  drawStickLimb(ctx, frontSh[0], frontSh[1], frontArm.jx, frontArm.jy, frontArm.ex, frontArm.ey, limbW, 0, handR);

  if (prop === 'rod') {
    ctx.save();
    ctx.strokeStyle = '#6B4226';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frontArm.ex, frontArm.ey);
    ctx.lineTo(frontArm.ex + dir * 240, frontArm.ey - 220);
    ctx.stroke();
    // Fishing line dipping down
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(frontArm.ex + dir * 240, frontArm.ey - 220);
    ctx.lineTo(frontArm.ex + dir * 255, FOOT_BASE_Y);
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'key') {
    ctx.save();
    ctx.translate(frontArm.ex + dir * 22, frontArm.ey);
    ctx.fillStyle = '#F2C94C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(dir > 0 ? 14 : -48, -6, 34, 12);
    ctx.strokeRect(dir > 0 ? 14 : -48, -6, 34, 12);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws Paçoca (cute caramel 2D storybook dog on the kitchen floor!)
 */
export function drawDogRig(ctx, state, t) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.scale(0.5, 0.5);

  const cx = LOGICAL_W * 0.5;
  const dir = state.dir ?? 1;
  const crying = Boolean(state.crying);
  const bob = Math.sin(t * 6.0) * 8;
  const baseY = FOOT_BASE_Y;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;

  // Tail wag/droop
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(cx - dir * 135, baseY - 190);
  ctx.quadraticCurveTo(cx - dir * 195, baseY - 230 + bob, cx - dir * 215, baseY - 170);
  ctx.stroke();

  // Legs planted strictly at baseY
  ctx.lineWidth = 26;
  for (const lx of [-95, -45, 55, 105]) {
    ctx.beginPath();
    ctx.moveTo(cx + lx, baseY - 140);
    ctx.lineTo(cx + lx, baseY);
    ctx.stroke();
  }

  // Caramel dog body
  ctx.fillStyle = '#D9934C';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 190, 155, 95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dog head looking down toward empty floor
  const hx = cx + dir * 145;
  const hy = baseY - 285 + bob * 0.4;
  ctx.fillStyle = '#E5A35E';
  ctx.beginPath();
  ctx.arc(hx, hy, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floppy ear
  ctx.fillStyle = '#A8662E';
  ctx.beginPath();
  ctx.ellipse(hx - dir * 55, hy + 20, 36, 72, dir * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nose & sad eye + tears
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(hx + dir * 88, hy + 18, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx + dir * 26, hy - 18, 16, 0, Math.PI * 2);
  ctx.fill();

  if (crying) {
    ctx.fillStyle = '#70C8FF';
    const ty = (t * 95) % 45;
    ctx.beginPath();
    ctx.ellipse(hx + dir * 26, hy + 18 + ty, 10, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Creates a metric-scale, bottom-pivot 2D billboard character + ground contact shadow disc.
 * GUARANTEES:
 * - geo.translate(0, heightM / 2, 0) -> mesh.position.y = groundY puts soles flush on surface!
 * - Cylindrical Y-axis-only billboarding (NEVER full lookAt -> zero floating feet!)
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

export function createBillboardCharacter(scene, spec) {
  const heightM = spec.heightM || 1.70;
  const widthM = heightM * 0.80;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const geo = new THREE.PlaneGeometry(widthM, heightM);
  geo.translate(0, heightM / 2, 0); // BOTTOM-PIVOT: y = 0 IS SOLE OF FEET!

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  // Ground contact shadow disc (parallel to floor at y = groundY + 0.015)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d');
  const g = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(18, 14, 12, 0.56)');
  g.addColorStop(0.65, 'rgba(18, 14, 12, 0.28)');
  g.addColorStop(1, 'rgba(18, 14, 12, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shCanvas);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shTex,
    transparent: true,
    depthWrite: false,
    opacity: 1.0,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(widthM * 0.85, widthM * 0.45), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  return {
    spec,
    canvas,
    ctx,
    tex,
    mesh,
    shadow,
    shadowMat,
    setVisible(v) {
      mesh.visible = v;
      shadow.visible = v;
    },
    update(x, groundY, z, camera, state, t) {
      mesh.visible = true;
      mesh.position.set(x, groundY, z);
      // STRICT CYLINDRICAL Y-AXIS-ONLY BILLBOARDING (NEVER pitch/tilt!)
      const yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
      mesh.rotation.set(0, yaw, 0);

      // Shadow opacity (0 = shadowless!)
      const shOpacity = state.shadowOpacity ?? 1.0;
      const shScale = state.shadowScale ?? 1.0;
      shadow.visible = shOpacity > 0.01;
      if (shadow.visible) {
        shadow.position.set(x, groundY + 0.016, z - 0.12);
        shadow.scale.setScalar(shScale);
        shadowMat.opacity = shOpacity;
      }

      if (spec.isDog) {
        drawDogRig(ctx, state, t);
      } else {
        drawCharacterRig(ctx, spec, state, t);
      }
      tex.needsUpdate = true;
    },
  };
}
