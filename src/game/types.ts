export type ScreenId = 'HOME' | 'MISSIONS' | 'HEROES' | 'UPGRADES' | 'SETTINGS' | 'PLAYING';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type BiomeId = 'ruins' | 'forest' | 'castle' | 'cavern' | 'throne';

export type HeroId = 'kaelen' | 'vespera' | 'thane';

export type EnemyClass =
  | 'soldier'
  | 'knight'
  | 'assassin'
  | 'brute'
  | 'wraith'
  | 'elite';

export type BossId = 'malakor' | 'nyx' | 'gorgath' | 'vael' | 'umbra';

export type SkillId = 'shadow_dash' | 'eclipse_wave' | 'void_tempest' | 'iron_riposte';

export type UpgradeStatId = 'vitality' | 'might' | 'flow' | 'resolve';

export type FighterAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'heavy'
  | 'air_attack'
  | 'block'
  | 'dash'
  | 'special'
  | 'ultimate'
  | 'hurt'
  | 'death'
  | 'victory';

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  weaponName: string;
  description: string;
  unlockCost: number;
  accentColor: string;
  glowColor: string;
  scarfColor: string;
  baseHp: number;
  baseDamage: number;
  baseSpeed: number;
  attackSpeedMul: number;
  critChance: number;
  specialName: string;
  ultimateName: string;
  weaponStyle: 'katana' | 'daggers' | 'greatsword';
}

export interface SkillDefinition {
  id: SkillId;
  name: string;
  kind: 'active' | 'passive';
  description: string;
  maxRank: number;
  unlockCost: number;
  upgradeBaseCost: number;
}

export interface MissionWave {
  enemies: Array<{
    type: EnemyClass;
    count: number;
  }>;
  bossId?: BossId;
}

export interface MissionDefinition {
  id: number;
  title: string;
  biome: BiomeId;
  biomeLabel: string;
  objective: string;
  recommendedLevel: number;
  difficulty: number; // multiplier 1.0 .. 3.2
  rewardCoins: number;
  rewardXp: number;
  arenaWidth: number;
  waves: MissionWave[];
  bossId?: BossId;
  bossName?: string;
}

export interface GameSettings {
  quality: GraphicsQuality;
  soundVolume: number; // 0..1
  musicVolume: number; // 0..1
  vibration: boolean;
  sensitivity: number; // 0.5..1.5
}

export interface SaveData {
  selectedHero: HeroId;
  unlockedHeroes: HeroId[];
  level: number;
  xp: number;
  coins: number;
  highestUnlockedMission: number;
  completedMissions: number[];
  statUpgrades: Record<UpgradeStatId, number>;
  skillRanks: Record<SkillId, number>; // 0 = locked, 1..5 = unlocked rank
  settings: GameSettings;
}

export interface EffectiveHeroStats {
  maxHp: number;
  maxEnergy: number;
  energyRegen: number;
  attackDamage: number;
  moveSpeed: number;
  critChance: number;
  defense: number; // damage reduction fraction 0..0.45
  attackSpeedMul: number;
}

export interface InputState {
  moveX: number; // -1..1 from virtual joystick or keyboard
  moveY: number; // -1..1 from virtual joystick or keyboard
  jumpJustPressed: boolean;
  attackJustPressed: boolean;
  heavyJustPressed: boolean;
  specialJustPressed: boolean;
  ultimateJustPressed: boolean;
  dashJustPressed: boolean;
  blockHeld: boolean;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  comboCount: number;
  comboTimer: number;
  waveIndex: number;
  totalWaves: number;
  enemiesRemaining: number;
  coinsEarned: number;
  xpEarned: number;
  kills: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  ultimateCooldown: number;
  ultimateMaxCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  bannerText: string | null;
  zoom: number;
  bossSlain: {
    name: string;
    title: string;
    bountyCoins: number;
    bountyXp: number;
  } | null;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
    maxPhases: number;
    accent: string;
  } | null;
  status: 'playing' | 'paused' | 'victory' | 'defeat';
}
