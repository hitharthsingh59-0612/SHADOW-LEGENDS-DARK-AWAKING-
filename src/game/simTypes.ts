import {
  BiomeId,
  BossId,
  EnemyClass,
  FighterAnimState,
  GraphicsQuality,
  HeroId,
} from './types';

export const LOGICAL_HEIGHT = 540;
export const GROUND_Y = 446;

export interface ScarfNode {
  x: number;
  y: number;
}

export interface PlayerEntity {
  heroId: HeroId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  anim: FighterAnimState;
  animTime: number;
  animDuration: number;
  comboStep: 0 | 1 | 2 | 3;
  comboWindow: number;
  bufferedAttack: 'light' | 'heavy' | null;
  attackHasHit: boolean;
  invulnTimer: number;
  hitFlash: number;
  blocking: boolean;
  blockStartTimer: number; // for perfect parry window
  dashCooldown: number;
  specialCooldown: number;
  ultimateCooldown: number;
  ultimateTimer: number;
  ultimateTick: number;
  scarf: ScarfNode[];
  squashX: number;
  squashY: number;
}

export interface EnemyEntity {
  id: number;
  kind: 'enemy' | 'boss';
  enemyClass?: EnemyClass;
  bossId?: BossId;
  name: string;
  title?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  width: number;
  height: number;
  flying: boolean;
  canBlock: boolean;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  windupTime: number;
  attackCooldown: number;
  cooldownTimer: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'dead' | 'special_windup' | 'special_exec';
  stateTimer: number;
  hasHitPlayer: boolean;
  hitFlash: number;
  stunTimer: number;
  deadTimer: number;
  phase: number;
  maxPhases: number;
  patternIndex: number;
  accent: string;
  secondaryAccent: string;
  xpValue: number;
  coinValue: number;
  hoverOffset: number;
  telegraphType?: 'melee' | 'slam' | 'dash' | 'ranged' | 'pillars';
  targetX?: number;
}

export interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  kind: 'wave' | 'orb' | 'pillar' | 'dagger';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  piercing: boolean;
  hitIds: Set<number>;
}

export interface SlashEffect {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  startAngle: number;
  endAngle: number;
  radius: number;
  thickness: number;
  color: string;
  glow: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface DamageNumber {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface AmbientEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

export interface RenderWorldState {
  biome: BiomeId;
  arenaWidth: number;
  camX: number;
  camZoom: number;
  shakeX: number;
  shakeY: number;
  time: number;
  quality: GraphicsQuality;
  ultimateDim: number;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  slashes: SlashEffect[];
  particles: Particle[];
  damageNumbers: DamageNumber[];
  embers: AmbientEmber[];
}
