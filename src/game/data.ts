import {
  BossId,
  EnemyClass,
  HeroDefinition,
  HeroId,
  MissionDefinition,
  SkillDefinition,
  SkillId,
  UpgradeStatId,
} from './types';

export const HEROES: Record<HeroId, HeroDefinition> = {
  kaelen: {
    id: 'kaelen',
    name: 'Kaelen',
    title: 'The Ashblade',
    weaponName: 'Crimson Eclipse Katana',
    description:
      'A disciplined shadow swordsman who channels eclipsed flame through razor-fast three-hit combos and piercing wave slashes.',
    unlockCost: 0,
    accentColor: '#ef4444',
    glowColor: '#fca5a5',
    scarfColor: '#dc2626',
    baseHp: 220,
    baseDamage: 26,
    baseSpeed: 390,
    attackSpeedMul: 1.0,
    critChance: 0.14,
    specialName: 'Eclipse Crescent',
    ultimateName: 'Crimson Cataclysm',
    weaponStyle: 'katana',
  },
  vespera: {
    id: 'vespera',
    name: 'Vespera',
    title: 'Nightfang Assassin',
    weaponName: 'Twin Void Daggers',
    description:
      'Blisteringly agile rogue of the shattered veil. Strikes at lethal tempo with high critical precision and shadow-step bursts.',
    unlockCost: 650,
    accentColor: '#a855f7',
    glowColor: '#e9d5ff',
    scarfColor: '#9333ea',
    baseHp: 185,
    baseDamage: 23,
    baseSpeed: 455,
    attackSpeedMul: 1.24,
    critChance: 0.26,
    specialName: 'Phantom Volley',
    ultimateName: 'Midnight Severance',
    weaponStyle: 'daggers',
  },
  thane: {
    id: 'thane',
    name: 'Thane',
    title: 'Ironwraith Vanguard',
    weaponName: 'Solstice Greatsword',
    description:
      'Armored executioner wielding a cursed colossal blade. Crushes shields, shatters poise, and endures brutal boss onslaughts.',
    unlockCost: 1100,
    accentColor: '#f59e0b',
    glowColor: '#fde68a',
    scarfColor: '#d97706',
    baseHp: 300,
    baseDamage: 35,
    baseSpeed: 345,
    attackSpeedMul: 0.86,
    critChance: 0.12,
    specialName: 'Shatter Nova',
    ultimateName: 'Solar Judgment',
    weaponStyle: 'greatsword',
  },
};

export const HERO_LIST: HeroDefinition[] = [HEROES.kaelen, HEROES.vespera, HEROES.thane];

export const SKILLS: Record<SkillId, SkillDefinition> = {
  eclipse_wave: {
    id: 'eclipse_wave',
    name: 'Special: Eclipse Wave',
    kind: 'active',
    description: 'Unleash a forward shadow-energy wave that pierces foes and breaks shields.',
    maxRank: 5,
    unlockCost: 0,
    upgradeBaseCost: 160,
  },
  void_tempest: {
    id: 'void_tempest',
    name: 'Ultimate: Void Tempest',
    kind: 'active',
    description: 'Channel an invincible multi-slash eclipse storm across the battlefield.',
    maxRank: 5,
    unlockCost: 0,
    upgradeBaseCost: 240,
  },
  shadow_dash: {
    id: 'shadow_dash',
    name: 'Shadow Step',
    kind: 'active',
    description: 'Phase forward with brief invulnerability; higher ranks reduce cooldown and leave damaging afterimages.',
    maxRank: 5,
    unlockCost: 180,
    upgradeBaseCost: 170,
  },
  iron_riposte: {
    id: 'iron_riposte',
    name: 'Guard Riposte',
    kind: 'passive',
    description: 'Blocking right before an enemy strike triggers a golden parry shockwave and restores Energy.',
    maxRank: 5,
    unlockCost: 220,
    upgradeBaseCost: 190,
  },
};

export const SKILL_LIST: SkillDefinition[] = [
  SKILLS.eclipse_wave,
  SKILLS.void_tempest,
  SKILLS.shadow_dash,
  SKILLS.iron_riposte,
];

export interface StatUpgradeInfo {
  id: UpgradeStatId;
  name: string;
  bonusLabel: string;
  description: string;
  maxLevel: number;
  baseCost: number;
}

export const STAT_UPGRADES: StatUpgradeInfo[] = [
  {
    id: 'vitality',
    name: 'Vitality',
    bonusLabel: '+28 Max Health / lvl',
    description: 'Hardens your shadow vessel to withstand devastating boss strikes.',
    maxLevel: 12,
    baseCost: 100,
  },
  {
    id: 'might',
    name: 'Shadow Might',
    bonusLabel: '+5 Attack Power / lvl',
    description: 'Sharpens melee combos, heavy cleaves, and special wave scaling.',
    maxLevel: 12,
    baseCost: 120,
  },
  {
    id: 'flow',
    name: 'Abyssal Flow',
    bonusLabel: '+10 Max Energy & Regen',
    description: 'Expands energy capacity and accelerates energy regeneration during combat.',
    maxLevel: 10,
    baseCost: 110,
  },
  {
    id: 'resolve',
    name: 'Iron Resolve',
    bonusLabel: '+3% Armor & +1.5% Crit',
    description: 'Reduces incoming damage and boosts critical strike lethality.',
    maxLevel: 10,
    baseCost: 130,
  },
];

export interface EnemyArchetype {
  type: EnemyClass;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  attackRange: number;
  windupTime: number;
  attackCooldown: number;
  height: number;
  width: number;
  flying: boolean;
  canBlock: boolean;
  xpValue: number;
  coinValue: number;
  color: string;
  accent: string;
}

export const ENEMY_ARCHETYPES: Record<EnemyClass, EnemyArchetype> = {
  soldier: {
    type: 'soldier',
    name: 'Shadow Soldier',
    hp: 65,
    damage: 13,
    speed: 195,
    attackRange: 64,
    windupTime: 0.38,
    attackCooldown: 1.15,
    height: 92,
    width: 38,
    flying: false,
    canBlock: false,
    xpValue: 18,
    coinValue: 14,
    color: '#18181b',
    accent: '#ef4444',
  },
  assassin: {
    type: 'assassin',
    name: 'Fast Assassin',
    hp: 52,
    damage: 16,
    speed: 310,
    attackRange: 58,
    windupTime: 0.26,
    attackCooldown: 0.85,
    height: 88,
    width: 34,
    flying: false,
    canBlock: false,
    xpValue: 24,
    coinValue: 19,
    color: '#0f172a',
    accent: '#a855f7',
  },
  knight: {
    type: 'knight',
    name: 'Dark Knight',
    hp: 130,
    damage: 21,
    speed: 145,
    attackRange: 76,
    windupTime: 0.52,
    attackCooldown: 1.45,
    height: 102,
    width: 46,
    flying: false,
    canBlock: true,
    xpValue: 34,
    coinValue: 28,
    color: '#1e1b2e',
    accent: '#38bdf8',
  },
  brute: {
    type: 'brute',
    name: 'Heavy Monster',
    hp: 215,
    damage: 32,
    speed: 105,
    attackRange: 92,
    windupTime: 0.68,
    attackCooldown: 1.85,
    height: 132,
    width: 64,
    flying: false,
    canBlock: false,
    xpValue: 48,
    coinValue: 42,
    color: '#1c1917',
    accent: '#f97316',
  },
  wraith: {
    type: 'wraith',
    name: 'Dread Wraith',
    hp: 72,
    damage: 17,
    speed: 185,
    attackRange: 300,
    windupTime: 0.55,
    attackCooldown: 1.9,
    height: 82,
    width: 44,
    flying: true,
    canBlock: false,
    xpValue: 30,
    coinValue: 24,
    color: '#090d16',
    accent: '#22d3ee',
  },
  elite: {
    type: 'elite',
    name: 'Elite Warrior',
    hp: 165,
    damage: 26,
    speed: 235,
    attackRange: 82,
    windupTime: 0.34,
    attackCooldown: 1.05,
    height: 104,
    width: 44,
    flying: false,
    canBlock: true,
    xpValue: 55,
    coinValue: 48,
    color: '#1f1018',
    accent: '#fbbf24',
  },
};

export interface BossArchetype {
  id: BossId;
  name: string;
  title: string;
  hp: number;
  damage: number;
  speed: number;
  height: number;
  width: number;
  maxPhases: number;
  accent: string;
  secondaryAccent: string;
  xpReward: number;
  coinReward: number;
}

export const BOSS_ARCHETYPES: Record<BossId, BossArchetype> = {
  malakor: {
    id: 'malakor',
    name: 'Malakor',
    title: 'Warden of Ashes',
    hp: 760,
    damage: 30,
    speed: 175,
    height: 150,
    width: 68,
    maxPhases: 2,
    accent: '#ef4444',
    secondaryAccent: '#f97316',
    xpReward: 180,
    coinReward: 220,
  },
  nyx: {
    id: 'nyx',
    name: 'Lady Nyx',
    title: 'Weaver of Thorns',
    hp: 980,
    damage: 34,
    speed: 270,
    height: 136,
    width: 56,
    maxPhases: 2,
    accent: '#c084fc',
    secondaryAccent: '#22d3ee',
    xpReward: 260,
    coinReward: 320,
  },
  gorgath: {
    id: 'gorgath',
    name: 'Gorgath',
    title: 'Crystal Colossus',
    hp: 1380,
    damage: 42,
    speed: 140,
    height: 172,
    width: 82,
    maxPhases: 2,
    accent: '#38bdf8',
    secondaryAccent: '#818cf8',
    xpReward: 360,
    coinReward: 440,
  },
  vael: {
    id: 'vael',
    name: 'General Vael',
    title: 'Fallen Vanguard',
    hp: 1720,
    damage: 46,
    speed: 235,
    height: 152,
    width: 64,
    maxPhases: 2,
    accent: '#fbbf24',
    secondaryAccent: '#ef4444',
    xpReward: 480,
    coinReward: 580,
  },
  umbra: {
    id: 'umbra',
    name: 'Lord Umbra',
    title: 'Sovereign of the Eclipse',
    hp: 2550,
    damage: 52,
    speed: 255,
    height: 164,
    width: 70,
    maxPhases: 3,
    accent: '#dc2626',
    secondaryAccent: '#a855f7',
    xpReward: 850,
    coinReward: 1000,
  },
};

export const MISSIONS: MissionDefinition[] = [
  {
    id: 1,
    title: 'Outskirts of Ash',
    biome: 'ruins',
    biomeLabel: 'Destroyed Kingdom',
    objective: 'Clear 3 vanguard waves of shadow scouts.',
    recommendedLevel: 1,
    difficulty: 1.0,
    rewardCoins: 140,
    rewardXp: 90,
    arenaWidth: 2100,
    waves: [
      { enemies: [{ type: 'soldier', count: 3 }] },
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'assassin', count: 1 }] },
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'assassin', count: 2 }] },
    ],
  },
  {
    id: 2,
    title: 'Whispering Timber',
    biome: 'forest',
    biomeLabel: 'Blood-Moon Forest',
    objective: 'Purge the woodland ambush and aerial Dread Wraiths.',
    recommendedLevel: 2,
    difficulty: 1.18,
    rewardCoins: 185,
    rewardXp: 130,
    arenaWidth: 2300,
    waves: [
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'wraith', count: 1 }] },
      { enemies: [{ type: 'assassin', count: 3 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'assassin', count: 2 }, { type: 'wraith', count: 2 }] },
    ],
  },
  {
    id: 3,
    title: 'Keep of Fallen Banners',
    biome: 'castle',
    biomeLabel: 'Cursed Castle',
    objective: 'Breach the outer gate and defeat Warden Malakor.',
    recommendedLevel: 3,
    difficulty: 1.35,
    rewardCoins: 260,
    rewardXp: 200,
    arenaWidth: 2200,
    bossId: 'malakor',
    bossName: 'Malakor, Warden of Ashes',
    waves: [
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'knight', count: 1 }] },
      { enemies: [{ type: 'knight', count: 2 }, { type: 'assassin', count: 2 }] },
      { enemies: [{ type: 'soldier', count: 2 }], bossId: 'malakor' },
    ],
  },
  {
    id: 4,
    title: 'Hollow Catacombs',
    biome: 'cavern',
    biomeLabel: 'Crystal Caverns',
    objective: 'Shatter the subterranean guard and Heavy Monsters.',
    recommendedLevel: 4,
    difficulty: 1.55,
    rewardCoins: 300,
    rewardXp: 240,
    arenaWidth: 2400,
    waves: [
      { enemies: [{ type: 'soldier', count: 3 }, { type: 'brute', count: 1 }] },
      { enemies: [{ type: 'knight', count: 2 }, { type: 'wraith', count: 2 }, { type: 'brute', count: 1 }] },
      { enemies: [{ type: 'brute', count: 2 }, { type: 'assassin', count: 3 }] },
    ],
  },
  {
    id: 5,
    title: 'Crimson Canopy',
    biome: 'forest',
    biomeLabel: 'Blood-Moon Forest',
    objective: 'Hunt down Lady Nyx beneath the cursed canopy.',
    recommendedLevel: 5,
    difficulty: 1.75,
    rewardCoins: 380,
    rewardXp: 310,
    arenaWidth: 2300,
    bossId: 'nyx',
    bossName: 'Lady Nyx, Weaver of Thorns',
    waves: [
      { enemies: [{ type: 'assassin', count: 3 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'elite', count: 1 }, { type: 'assassin', count: 3 }] },
      { enemies: [{ type: 'wraith', count: 1 }], bossId: 'nyx' },
    ],
  },
  {
    id: 6,
    title: 'Bastion Ramparts',
    biome: 'castle',
    biomeLabel: 'Cursed Castle',
    objective: 'Hold the inner battlements against armored legions.',
    recommendedLevel: 6,
    difficulty: 1.95,
    rewardCoins: 430,
    rewardXp: 360,
    arenaWidth: 2500,
    waves: [
      { enemies: [{ type: 'knight', count: 3 }, { type: 'soldier', count: 3 }] },
      { enemies: [{ type: 'brute', count: 2 }, { type: 'elite', count: 1 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'knight', count: 2 }, { type: 'elite', count: 2 }, { type: 'assassin', count: 2 }] },
    ],
  },
  {
    id: 7,
    title: 'Obsidian Depths',
    biome: 'cavern',
    biomeLabel: 'Crystal Caverns',
    objective: 'Descend into the abyssal rift and fell Gorgath.',
    recommendedLevel: 7,
    difficulty: 2.18,
    rewardCoins: 520,
    rewardXp: 440,
    arenaWidth: 2400,
    bossId: 'gorgath',
    bossName: 'Gorgath, Crystal Colossus',
    waves: [
      { enemies: [{ type: 'brute', count: 2 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'knight', count: 2 }, { type: 'elite', count: 2 }] },
      { enemies: [], bossId: 'gorgath' },
    ],
  },
  {
    id: 8,
    title: 'Ruined Capital',
    biome: 'ruins',
    biomeLabel: 'Destroyed Kingdom',
    objective: 'Reclaim the shattered plaza from all shadow orders.',
    recommendedLevel: 8,
    difficulty: 2.42,
    rewardCoins: 600,
    rewardXp: 520,
    arenaWidth: 2600,
    waves: [
      { enemies: [{ type: 'soldier', count: 4 }, { type: 'assassin', count: 3 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'knight', count: 3 }, { type: 'brute', count: 2 }, { type: 'elite', count: 1 }] },
      { enemies: [{ type: 'elite', count: 3 }, { type: 'wraith', count: 3 }, { type: 'brute', count: 1 }] },
    ],
  },
  {
    id: 9,
    title: 'Black Spire Ascent',
    biome: 'castle',
    biomeLabel: 'Cursed Castle',
    objective: 'Defeat the royal vanguard led by General Vael.',
    recommendedLevel: 9,
    difficulty: 2.7,
    rewardCoins: 720,
    rewardXp: 640,
    arenaWidth: 2500,
    bossId: 'vael',
    bossName: 'General Vael, Fallen Vanguard',
    waves: [
      { enemies: [{ type: 'knight', count: 3 }, { type: 'elite', count: 2 }] },
      { enemies: [{ type: 'brute', count: 2 }, { type: 'elite', count: 2 }, { type: 'wraith', count: 2 }] },
      { enemies: [], bossId: 'vael' },
    ],
  },
  {
    id: 10,
    title: 'The Eclipse Throne',
    biome: 'throne',
    biomeLabel: 'Abyssal Sanctum',
    objective: 'Shatter the Dark Awakening and defeat Lord Umbra.',
    recommendedLevel: 10,
    difficulty: 3.05,
    rewardCoins: 1200,
    rewardXp: 1000,
    arenaWidth: 2400,
    bossId: 'umbra',
    bossName: 'Lord Umbra, Sovereign of the Eclipse',
    waves: [
      { enemies: [{ type: 'elite', count: 2 }, { type: 'assassin', count: 3 }, { type: 'wraith', count: 2 }] },
      { enemies: [{ type: 'knight', count: 2 }, { type: 'brute', count: 2 }, { type: 'elite', count: 2 }] },
      { enemies: [], bossId: 'umbra' },
    ],
  },
];
