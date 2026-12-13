import { HEROES } from './data';
import {
  EnemyEntity,
  GROUND_Y,
  LOGICAL_HEIGHT,
  PlayerEntity,
  RenderWorldState,
} from './simTypes';
import { BiomeId, GraphicsQuality } from './types';

interface BiomePalette {
  skyTop: string;
  skyBottom: string;
  moonColor: string;
  moonRim: string;
  farColor: string;
  midColor: string;
  groundTop: string;
  groundBody: string;
  groundHighlight: string;
  emberColor: string;
}

const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  ruins: {
    skyTop: '#08090e',
    skyBottom: '#1c1117',
    moonColor: '#7f1d1d',
    moonRim: '#ef4444',
    farColor: '#13111c',
    midColor: '#1c1926',
    groundTop: '#262130',
    groundBody: '#0e0c14',
    groundHighlight: '#ef444455',
    emberColor: '#fb7185',
  },
  forest: {
    skyTop: '#060a0d',
    skyBottom: '#141e26',
    moonColor: '#581c87',
    moonRim: '#c084fc',
    farColor: '#0d151d',
    midColor: '#15202b',
    groundTop: '#1c262e',
    groundBody: '#090e12',
    groundHighlight: '#a855f744',
    emberColor: '#c084fc',
  },
  castle: {
    skyTop: '#09090f',
    skyBottom: '#231318',
    moonColor: '#991b1b',
    moonRim: '#f87171',
    farColor: '#15121d',
    midColor: '#211b2a',
    groundTop: '#2e2738',
    groundBody: '#100d16',
    groundHighlight: '#f59e0b44',
    emberColor: '#fbbf24',
  },
  cavern: {
    skyTop: '#040812',
    skyBottom: '#0d1e33',
    moonColor: '#0e7490',
    moonRim: '#38bdf8',
    farColor: '#091424',
    midColor: '#102138',
    groundTop: '#162b47',
    groundBody: '#070f1c',
    groundHighlight: '#38bdf866',
    emberColor: '#38bdf8',
  },
  throne: {
    skyTop: '#050408',
    skyBottom: '#2b0912',
    moonColor: '#b91c1c',
    moonRim: '#fca5a5',
    farColor: '#170a14',
    midColor: '#260f1e',
    groundTop: '#331425',
    groundBody: '#0d050a',
    groundHighlight: '#ef444477',
    emberColor: '#ef4444',
  },
};

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  logicalWidth: number,
  world: RenderWorldState
): void {
  const palette = BIOME_PALETTES[world.biome];
  const useGlow = world.quality === 'high';
  const useMidDetail = world.quality !== 'low';

  ctx.save();

  // 1. Sky backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, logicalWidth, LOGICAL_HEIGHT);

  // 2. Eclipse / Celestial body (very slow parallax)
  const moonX = logicalWidth * 0.72 - world.camX * 0.04;
  const moonY = 122;
  const moonR = world.biome === 'throne' ? 68 : 54;
  if (useMidDetail) {
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 2.5);
    halo.addColorStop(0, `${palette.moonRim}44`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.moonColor;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  if (world.biome === 'throne' || world.biome === 'castle') {
    // Eclipse dark core
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(moonX - 6, moonY - 4, moonR * 0.84, 0, Math.PI * 2);
    ctx.fill();
  }

  // Apply camera shake after sky/moon
  ctx.translate(world.shakeX, world.shakeY);

  // 3. Far Parallax Silhouette (0.18x camX)
  drawFarParallax(ctx, logicalWidth, world.camX * 0.18, world.biome, palette.farColor);

  // 4. Midground Parallax Silhouette (0.42x camX)
  if (useMidDetail) {
    drawMidParallax(ctx, logicalWidth, world.camX * 0.42, world.biome, palette.midColor, palette.moonRim);
  }

  // 5. Ambient floating embers
  const emberStep = world.quality === 'low' ? 3 : world.quality === 'medium' ? 2 : 1;
  ctx.fillStyle = palette.emberColor;
  for (let i = 0; i < world.embers.length; i += emberStep) {
    const e = world.embers[i];
    const sx = ((e.x - world.camX * 0.65) % (logicalWidth + 80) + logicalWidth + 80) % (logicalWidth + 80) - 40;
    ctx.globalAlpha = e.alpha;
    ctx.fillRect(sx, e.y, e.size, e.size);
  }
  ctx.globalAlpha = 1;

  // 6. Ultimate dramatic dim overlay
  if (world.ultimateDim > 0.01) {
    ctx.fillStyle = `rgba(4, 3, 10, ${Math.min(0.68, world.ultimateDim * 0.68)})`;
    ctx.fillRect(-40, -40, logicalWidth + 80, LOGICAL_HEIGHT + 80);
  }

  // 7. World Space Entities with Ground-Anchored Camera Zoom
  ctx.save();
  const zoom = world.camZoom || 1;
  ctx.translate(0, GROUND_Y);
  ctx.scale(zoom, zoom);
  ctx.translate(-world.camX, -GROUND_Y);

  const visibleWorldWidth = logicalWidth / zoom;

  // Ground surface & arena stone floor
  drawGround(ctx, world.camX, visibleWorldWidth, world.arenaWidth, palette, useMidDetail);

  // Pillar / hazard projectiles on ground
  for (let i = 0; i < world.projectiles.length; i++) {
    const p = world.projectiles[i];
    if (!p.active) continue;
    drawProjectile(ctx, p, useGlow);
  }

  // Enemies & Bosses
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.x < world.camX - 220 || e.x > world.camX + visibleWorldWidth + 220) continue;
    drawEnemy(ctx, e, world.time, useGlow);
  }

  // Player Hero
  drawPlayer(ctx, world.player, world.time, useGlow);

  // Weapon Slash Arcs
  for (let i = 0; i < world.slashes.length; i++) {
    const s = world.slashes[i];
    if (!s.active) continue;
    const t = s.life / s.maxLife;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.facing, 1);
    ctx.globalAlpha = Math.min(1, t * 1.4);
    if (useGlow) {
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 14;
    }
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.thickness * t;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle);
    ctx.stroke();

    ctx.strokeStyle = s.glow;
    ctx.lineWidth = Math.max(2, s.thickness * 0.35 * t);
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.96, s.startAngle + 0.1, s.endAngle - 0.05);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (let i = 0; i < world.particles.length; i++) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Floating Damage Numbers
  ctx.textAlign = 'center';
  for (let i = 0; i < world.damageNumbers.length; i++) {
    const dn = world.damageNumbers[i];
    if (!dn.active) continue;
    const alpha = Math.min(1, (dn.life / dn.maxLife) * 1.6);
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(18 * dn.scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#000000';
    ctx.fillText(dn.text, dn.x + 1.5, dn.y + 1.5);
    ctx.fillStyle = dn.color;
    ctx.fillText(dn.text, dn.x, dn.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore(); // end world space
  ctx.restore(); // end shake
}

function drawFarParallax(
  ctx: CanvasRenderingContext2D,
  w: number,
  offset: number,
  biome: BiomeId,
  color: string
): void {
  ctx.fillStyle = color;
  const tileW = 360;
  const start = Math.floor(offset / tileW) * tileW - offset;

  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = start; x <= w + tileW; x += tileW) {
    if (biome === 'castle' || biome === 'throne') {
      ctx.lineTo(x, 260);
      ctx.lineTo(x + 45, 260);
      ctx.lineTo(x + 65, 165);
      ctx.lineTo(x + 90, 260);
      ctx.lineTo(x + 170, 240);
      ctx.lineTo(x + 205, 130);
      ctx.lineTo(x + 240, 240);
      ctx.lineTo(x + 310, 275);
      ctx.lineTo(x + tileW, 260);
    } else if (biome === 'cavern') {
      ctx.lineTo(x, 290);
      ctx.lineTo(x + 80, 195);
      ctx.lineTo(x + 160, 270);
      ctx.lineTo(x + 250, 170);
      ctx.lineTo(x + tileW, 290);
    } else {
      ctx.lineTo(x, 310);
      ctx.lineTo(x + 90, 220);
      ctx.lineTo(x + 185, 280);
      ctx.lineTo(x + 270, 200);
      ctx.lineTo(x + tileW, 310);
    }
  }
  ctx.lineTo(w + tileW, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawMidParallax(
  ctx: CanvasRenderingContext2D,
  w: number,
  offset: number,
  biome: BiomeId,
  color: string,
  accent: string
): void {
  const step = 220;
  const start = Math.floor(offset / step) * step - offset;

  for (let x = start; x <= w + step; x += step) {
    ctx.fillStyle = color;
    if (biome === 'forest') {
      // Twisted dark trees
      ctx.fillRect(x + 40, 140, 22, GROUND_Y - 140);
      ctx.beginPath();
      ctx.moveTo(x + 51, 145);
      ctx.lineTo(x - 15, 220);
      ctx.lineTo(x + 51, 195);
      ctx.lineTo(x + 125, 225);
      ctx.closePath();
      ctx.fill();
    } else if (biome === 'cavern') {
      // Glowing crystal formations
      ctx.beginPath();
      ctx.moveTo(x + 30, GROUND_Y);
      ctx.lineTo(x + 55, 250);
      ctx.lineTo(x + 85, GROUND_Y);
      ctx.fill();

      ctx.fillStyle = `${accent}33`;
      ctx.beginPath();
      ctx.moveTo(x + 130, GROUND_Y);
      ctx.lineTo(x + 148, 315);
      ctx.lineTo(x + 168, GROUND_Y);
      ctx.fill();
    } else {
      // Broken gothic arches & pillars
      ctx.fillRect(x + 30, 210, 26, GROUND_Y - 210);
      ctx.fillRect(x + 140, 255, 24, GROUND_Y - 255);
      ctx.beginPath();
      ctx.moveTo(x + 26, 215);
      ctx.lineTo(x + 92, 175);
      ctx.lineTo(x + 98, 200);
      ctx.lineTo(x + 56, 225);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  camX: number,
  logicalWidth: number,
  arenaWidth: number,
  palette: BiomePalette,
  useDetail: boolean
): void {
  const startX = Math.max(0, camX - 40);
  const endX = Math.min(arenaWidth, camX + logicalWidth + 40);
  const span = endX - startX;

  ctx.fillStyle = palette.groundBody;
  ctx.fillRect(startX, GROUND_Y, span, LOGICAL_HEIGHT - GROUND_Y + 40);

  ctx.fillStyle = palette.groundTop;
  ctx.fillRect(startX, GROUND_Y, span, 14);

  ctx.fillStyle = palette.groundHighlight;
  ctx.fillRect(startX, GROUND_Y, span, 2);

  if (useDetail) {
    const tile = 90;
    const firstTile = Math.floor(startX / tile) * tile;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let x = firstTile; x < endX; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 2);
      ctx.lineTo(x - 10, GROUND_Y + 14);
      ctx.stroke();
    }
  }

  // Arena boundary rune barriers
  ctx.fillStyle = `${palette.moonRim}66`;
  ctx.fillRect(0, GROUND_Y - 140, 6, 140);
  ctx.fillRect(arenaWidth - 6, GROUND_Y - 140, 6, 140);
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerEntity,
  time: number,
  useGlow: boolean
): void {
  const hero = HEROES[p.heroId];

  // Draw billowing scarf behind character
  if (p.scarf.length > 1) {
    ctx.save();
    ctx.strokeStyle = p.hitFlash > 0 ? '#ffffff' : hero.scarfColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < p.scarf.length - 1; i++) {
      const a = p.scarf[i];
      const b = p.scarf[i + 1];
      ctx.lineWidth = Math.max(2, 9 - i * 1.4);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing * p.squashX, p.squashY);

  if (p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && p.anim !== 'dash' && p.anim !== 'ultimate') {
    ctx.globalAlpha = 0.52;
  }

  // Shadow underneath when near ground
  const heightAboveGround = Math.max(0, GROUND_Y - p.y);
  const shadowScale = Math.max(0.35, 1 - heightAboveGround / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, heightAboveGround, 22 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyColor = p.hitFlash > 0 ? '#ffffff' : '#09090b';
  const outlineColor = p.hitFlash > 0 ? '#ffffff' : hero.accentColor;

  // Compute limb angles from anim state
  const prog = p.animDuration > 0 ? Math.min(1, p.animTime / p.animDuration) : 0;
  let torsoLean = 0.08;
  let headY = -68;
  let hipY = -34;
  let lLeg = { kX: -8, kY: -17, fX: -12, fY: 0 };
  let rLeg = { kX: 10, kY: -17, fX: 12, fY: 0 };
  let rArm = { eX: 14, eY: -46, hX: 26, hY: -44 };
  let lArm = { eX: -12, eY: -44, hX: -20, hY: -36 };
  let swordAngle = -0.5;

  switch (p.anim) {
    case 'idle': {
      const bob = Math.sin(time * 4.2) * 2;
      hipY = -34 + bob;
      headY = -68 + bob;
      rArm = { eX: 12, eY: -46 + bob, hX: 24, hY: -42 + bob };
      lArm = { eX: -10, eY: -46 + bob, hX: -16, hY: -34 + bob };
      swordAngle = -0.6 + Math.sin(time * 3) * 0.06;
      break;
    }
    case 'run': {
      const cycle = time * 15;
      torsoLean = 0.34;
      const stride = Math.sin(cycle);
      const lift = Math.cos(cycle);
      hipY = -32 + Math.abs(stride) * 3;
      headY = -64 + Math.abs(stride) * 3;
      lLeg = {
        kX: stride * 14,
        kY: -16 - Math.max(0, -lift) * 6,
        fX: stride * 22 - 4,
        fY: -Math.max(0, -stride) * 8,
      };
      rLeg = {
        kX: -stride * 14,
        kY: -16 - Math.max(0, lift) * 6,
        fX: -stride * 22 - 4,
        fY: -Math.max(0, stride) * 8,
      };
      rArm = { eX: -stride * 10 - 6, eY: -42, hX: -stride * 16 - 10, hY: -36 };
      lArm = { eX: stride * 12 + 4, eY: -44, hX: stride * 18 + 8, hY: -40 };
      swordAngle = -2.4 + stride * 0.25;
      break;
    }
    case 'jump':
    case 'fall': {
      const rising = p.vy < 0;
      torsoLean = rising ? 0.16 : 0.24;
      hipY = -36;
      headY = -68;
      lLeg = { kX: -10, kY: -22, fX: -14, fY: -6 };
      rLeg = { kX: 14, kY: -24, fX: 8, fY: -10 };
      rArm = { eX: 14, eY: -54, hX: 22, hY: -60 };
      lArm = { eX: -14, eY: -52, hX: -24, hY: -58 };
      swordAngle = rising ? -1.2 : -0.4;
      break;
    }
    case 'attack1': {
      torsoLean = 0.42;
      const swing = Math.sin(prog * Math.PI);
      rArm = { eX: 16 + swing * 10, eY: -48, hX: 28 + swing * 12, hY: -44 + swing * 10 };
      swordAngle = -1.9 + prog * 3.1;
      lLeg = { kX: -12, kY: -16, fX: -18, fY: 0 };
      rLeg = { kX: 16, kY: -18, fX: 20, fY: 0 };
      break;
    }
    case 'attack2': {
      torsoLean = 0.48;
      rArm = { eX: 18, eY: -52, hX: 30, hY: -50 };
      swordAngle = 1.4 - prog * 3.4;
      lLeg = { kX: -14, kY: -16, fX: -20, fY: 0 };
      rLeg = { kX: 18, kY: -16, fX: 24, fY: 0 };
      break;
    }
    case 'attack3':
    case 'air_attack': {
      torsoLean = 0.56;
      rArm = { eX: 20, eY: -50, hX: 34, hY: -46 };
      lArm = { eX: 14, eY: -46, hX: 28, hY: -44 };
      swordAngle = -2.4 + prog * 4.8;
      break;
    }
    case 'heavy': {
      const windup = prog < 0.4;
      torsoLean = windup ? -0.22 : 0.6;
      if (windup) {
        rArm = { eX: -8, eY: -62, hX: -16, hY: -76 };
        swordAngle = -2.5;
      } else {
        const t = (prog - 0.4) / 0.6;
        rArm = { eX: 22, eY: -46 + t * 14, hX: 34, hY: -40 + t * 22 };
        swordAngle = -2.2 + t * 3.3;
      }
      lLeg = { kX: -14, kY: -16, fX: -22, fY: 0 };
      rLeg = { kX: 18, kY: -18, fX: 24, fY: 0 };
      break;
    }
    case 'block': {
      torsoLean = -0.08;
      hipY = -30;
      headY = -62;
      rArm = { eX: 14, eY: -44, hX: 20, hY: -56 };
      lArm = { eX: 8, eY: -42, hX: 18, hY: -48 };
      swordAngle = -1.55;
      break;
    }
    case 'dash': {
      torsoLean = 0.65;
      hipY = -30;
      headY = -58;
      rArm = { eX: -14, eY: -44, hX: -28, hY: -42 };
      swordAngle = -2.8;
      break;
    }
    case 'special':
    case 'ultimate': {
      torsoLean = 0.35;
      rArm = { eX: 20, eY: -54, hX: 34, hY: -52 };
      lArm = { eX: -14, eY: -54, hX: -26, hY: -58 };
      swordAngle = p.anim === 'ultimate' ? time * 24 : -0.3 + prog * 2.1;
      break;
    }
    case 'hurt': {
      torsoLean = -0.35;
      headY = -65;
      rArm = { eX: -10, eY: -46, hX: -18, hY: -40 };
      swordAngle = -2.1;
      break;
    }
    case 'death': {
      const fall = Math.min(1, prog * 1.3);
      ctx.translate(0, fall * 18);
      ctx.rotate(-fall * 1.48);
      break;
    }
    case 'victory': {
      torsoLean = -0.05;
      rArm = { eX: 12, eY: -58, hX: 18, hY: -78 };
      swordAngle = -1.55;
      break;
    }
  }

  const shoulderX = Math.sin(torsoLean) * 24;
  const shoulderY = hipY - 26;
  const headX = shoulderX + Math.sin(torsoLean) * 8;

  // Glow aura
  if (useGlow) {
    ctx.shadowColor = hero.accentColor;
    ctx.shadowBlur = p.anim === 'ultimate' ? 22 : 10;
  }

  // Stickman Limbs (thick crisp dark silhouette with colored rim accent)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw rim first then dark core for crisp contrast on dark backgrounds
  const drawLimb = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, w: number) => {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = w + 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  };

  // Back arm & back leg
  drawLimb(shoulderX, shoulderY, lArm.eX, lArm.eY, lArm.hX, lArm.hY, 7);
  drawLimb(0, hipY, lLeg.kX, lLeg.kY, lLeg.fX, lLeg.fY, 8.5);

  // Torso
  drawLimb(0, hipY, shoulderX * 0.5, (hipY + shoulderY) * 0.5, shoulderX, shoulderY, 11);

  // Front leg
  drawLimb(0, hipY, rLeg.kX, rLeg.kY, rLeg.fX, rLeg.fY, 9);

  // Head
  ctx.fillStyle = outlineColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 12.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 10.5, 0, Math.PI * 2);
  ctx.fill();

  // Hero headgear details
  if (hero.id === 'thane') {
    // Viking/obsidian horns
    ctx.strokeStyle = hero.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(headX - 4, headY - 9);
    ctx.lineTo(headX - 11, headY - 21);
    ctx.moveTo(headX + 5, headY - 9);
    ctx.lineTo(headX + 12, headY - 20);
    ctx.stroke();
  } else if (hero.id === 'vespera') {
    // Hooded cowl tip
    ctx.fillStyle = hero.accentColor;
    ctx.beginPath();
    ctx.moveTo(headX - 10, headY - 4);
    ctx.lineTo(headX - 19, headY - 12);
    ctx.lineTo(headX - 5, headY - 12);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing eye visor
  ctx.fillStyle = hero.glowColor;
  ctx.beginPath();
  ctx.moveTo(headX + 2, headY - 2);
  ctx.lineTo(headX + 10, headY - 4);
  ctx.lineTo(headX + 7, headY + 1);
  ctx.closePath();
  ctx.fill();

  // Front arm
  drawLimb(shoulderX, shoulderY, rArm.eX, rArm.eY, rArm.hX, rArm.hY, 7.5);

  // Weapon rendered in front hand
  ctx.save();
  ctx.translate(rArm.hX, rArm.hY);
  ctx.rotate(swordAngle);
  if (hero.weaponStyle === 'greatsword') {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-6, -4, 14, 8);
    ctx.fillStyle = hero.accentColor;
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(66, -2);
    ctx.lineTo(74, 0);
    ctx.lineTo(66, 4);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hero.glowColor;
    ctx.fillRect(10, -1, 56, 2);
  } else if (hero.weaponStyle === 'daggers') {
    ctx.fillStyle = hero.accentColor;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(36, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hero.glowColor;
    ctx.fillRect(2, -0.8, 28, 1.6);
  } else {
    // Curved Shadow Katana
    ctx.strokeStyle = hero.accentColor;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(26, -5, 58, -2);
    ctx.stroke();
    ctx.strokeStyle = hero.glowColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.quadraticCurveTo(26, -4, 56, -1.5);
    ctx.stroke();
  }
  ctx.restore();

  // Guard Shield Rune Arc when blocking
  if (p.anim === 'block') {
    ctx.strokeStyle = p.blockStartTimer > 0 ? '#fde047' : hero.glowColor;
    ctx.lineWidth = p.blockStartTimer > 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(14, -44, 30, -1.1, 1.1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  useGlow: boolean
): void {
  ctx.save();
  ctx.translate(e.x, e.y + (e.flying ? Math.sin(time * 4 + e.hoverOffset) * 8 : 0));

  if (e.state === 'dead') {
    ctx.globalAlpha = Math.max(0, 1 - e.deadTimer * 1.4);
    ctx.translate(0, e.deadTimer * 25);
  }

  // Telegraph ring / indicator during windup
  if (e.state === 'windup' || e.state === 'special_windup') {
    const pulse = 0.55 + Math.sin(time * 28) * 0.45;
    ctx.save();
    ctx.strokeStyle = e.state === 'special_windup' ? '#fbbf24' : '#ef4444';
    ctx.lineWidth = e.kind === 'boss' ? 3.5 : 2.5;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(0, -e.height * 0.55, e.kind === 'boss' ? 48 : 26, 0, Math.PI * 2);
    ctx.stroke();

    // Exclamation telegraph above head
    ctx.fillStyle = e.state === 'special_windup' ? '#fde047' : '#ef4444';
    ctx.font = '800 20px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -e.height - 14);
    ctx.restore();
  }

  ctx.scale(e.facing, 1);

  const scale = e.kind === 'boss' ? e.height / 95 : e.height / 92;
  ctx.scale(scale, scale);

  const flash = e.hitFlash > 0;
  const bodyColor = flash ? '#ffffff' : '#09090d';
  const rim = flash ? '#ffffff' : e.accent;

  if (useGlow) {
    ctx.shadowColor = e.accent;
    ctx.shadowBlur = e.kind === 'boss' ? (e.phase >= 2 ? 22 : 16) : 7;
  }

  // Custom Boss Phase-Enrage Aura
  if (e.kind === 'boss' && e.phase >= 2 && e.state !== 'dead') {
    ctx.save();
    ctx.strokeStyle = e.phase === 3 ? '#ef4444' : e.secondaryAccent;
    ctx.globalAlpha = 0.35 + Math.sin(time * 9) * 0.15;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, -48, 34 + Math.sin(time * 7) * 4, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Custom Damage / Stagger Recoil Animation for Bosses & Enemies
  const isHurt = e.state === 'hurt';
  if (isHurt) {
    ctx.translate(-5, e.kind === 'boss' ? 8 : 3);
    ctx.rotate(e.kind === 'boss' ? -0.22 : -0.16);
    if (e.kind === 'boss') {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, -48, 38, -0.6, 1.3);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const walk = Math.abs(e.vx) > 20 ? Math.sin(time * 12) : 0;
  const atk = e.state === 'attack' || e.state === 'special_exec' ? 1 : 0;
  const wind = e.state === 'windup' || e.state === 'special_windup' ? 1 : 0;

  if (e.flying) {
    // Dread Wraith spectral form
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.moveTo(-20, -30);
    ctx.lineTo(0, -76);
    ctx.lineTo(22, -30);
    ctx.lineTo(10, -8);
    ctx.lineTo(-12, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-16, -32);
    ctx.lineTo(0, -72);
    ctx.lineTo(18, -32);
    ctx.lineTo(7, -12);
    ctx.lineTo(-9, -15);
    ctx.closePath();
    ctx.fill();

    // Wings
    const flap = Math.sin(time * 10 + e.hoverOffset) * 14;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -50);
    ctx.lineTo(-34, -64 + flap);
    ctx.moveTo(6, -50);
    ctx.lineTo(30, -64 + flap);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(3, -62, 7, 4);
  } else {
    // Articulated Stickman Enemy / Monster / Boss
    const drawSeg = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      ctx.strokeStyle = rim;
      ctx.lineWidth = w + 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const bulk = e.enemyClass === 'brute' || e.kind === 'boss' ? 1.35 : 1.0;

    // Lady Nyx shadow wings / Lord Umbra abyssal cape
    if (e.bossId === 'nyx') {
      const wingFlap = Math.sin(time * 7) * 8;
      ctx.strokeStyle = e.secondaryAccent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -56);
      ctx.lineTo(-32, -74 + wingFlap);
      ctx.lineTo(-22, -38);
      ctx.closePath();
      ctx.stroke();
    } else if (e.bossId === 'umbra') {
      ctx.fillStyle = `${e.accent}44`;
      ctx.beginPath();
      ctx.moveTo(-2, -62);
      ctx.lineTo(-30 - Math.sin(time * 5) * 6, -6);
      ctx.lineTo(-6, -12);
      ctx.closePath();
      ctx.fill();
    }

    // Legs (boss kneels slightly on stagger/hurt)
    const kneeDrop = isHurt && e.kind === 'boss' ? 8 : 0;
    drawSeg(0, -34 + kneeDrop, -10 + walk * 14, 0, 8 * bulk);
    drawSeg(0, -34 + kneeDrop, 10 - walk * 14, 0, 8 * bulk);

    // Torso
    drawSeg(0, -34 + kneeDrop, 4, -60 + kneeDrop * 0.6, 10.5 * bulk);

    // Head
    const headY = -72 + kneeDrop * 0.6;
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(5, headY, 11 * bulk, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(5, headY, 9 * bulk, 0, Math.PI * 2);
    ctx.fill();

    // Unique Boss Crowns / Horns / Halos
    if (e.bossId === 'umbra') {
      // Sovereign Eclipse Halo + Crown
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(4, headY - 12, 16, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.bossId === 'gorgath') {
      // Crystal spikes
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.moveTo(-8, -56);
      ctx.lineTo(-20, -82);
      ctx.lineTo(-2, -64);
      ctx.fill();
    } else if (e.enemyClass === 'brute' || e.enemyClass === 'elite' || e.kind === 'boss') {
      ctx.strokeStyle = e.secondaryAccent || rim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, headY - 8);
      ctx.lineTo(-8, headY - 22);
      ctx.moveTo(10, headY - 8);
      ctx.lineTo(18, headY - 22);
      ctx.stroke();
    }

    // Glowing Eye
    ctx.fillStyle = e.secondaryAccent || '#fca5a5';
    ctx.fillRect(6, headY - 3, 7, 3.5);

    // Weapon Arm
    const armX = isHurt ? -10 : wind ? -14 : atk ? 30 : 18;
    const armY = isHurt ? -42 : wind ? -72 : atk ? -40 : -48;
    drawSeg(4, -56 + kneeDrop * 0.6, armX, armY, 7 * bulk);

    // Weapon (distinct shapes per boss/class)
    ctx.strokeStyle = rim;
    ctx.lineWidth = e.enemyClass === 'brute' || e.kind === 'boss' ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(armX, armY);
    if (isHurt) {
      ctx.lineTo(armX - 18, armY + 22);
    } else if (wind) {
      ctx.lineTo(armX - 18, armY - 26);
    } else if (atk) {
      ctx.lineTo(armX + (e.bossId === 'vael' ? 46 : 38), armY + 14);
    } else {
      ctx.lineTo(armX + (e.bossId === 'vael' ? 34 : 26), armY - 12);
    }
    ctx.stroke();

    // Shield for Dark Knight, Elite, & General Vael
    if (e.canBlock) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = e.accent;
      ctx.lineWidth = 2.5;
      ctx.fillRect(14, -64 + kneeDrop * 0.5, 10, 34);
      ctx.strokeRect(14, -64 + kneeDrop * 0.5, 10, 34);
    }
  }

  ctx.restore();

  // Enemy mini health bar above head (non-boss only; boss gets top HUD bar)
  if (e.kind === 'enemy' && e.state !== 'dead' && e.hp < e.maxHp) {
    const bw = 46;
    const bh = 5;
    const bx = e.x - bw * 0.5;
    const by = e.y - e.height - 16;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = e.accent;
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  p: {
    kind: 'wave' | 'orb' | 'pillar' | 'dagger';
    x: number;
    y: number;
    vx: number;
    radius: number;
    color: string;
    life: number;
    maxLife: number;
  },
  useGlow: boolean
): void {
  ctx.save();
  if (useGlow) {
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 14;
  }

  if (p.kind === 'wave') {
    const dir = p.vx >= 0 ? 1 : -1;
    ctx.translate(p.x, p.y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-10, 0, p.radius, -0.95, 0.95);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-8, 0, p.radius * 0.92, -0.8, 0.8);
    ctx.stroke();
  } else if (p.kind === 'pillar') {
    const t = Math.min(1, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.82 * t;
    ctx.fillRect(p.x - p.radius * 0.5, GROUND_Y - 190, p.radius, 190);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(p.x - p.radius * 0.18, GROUND_Y - 190, p.radius * 0.36, 190);
  } else {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
