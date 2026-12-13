import { HEROES, SKILLS, STAT_UPGRADES } from './data';
import {
  EffectiveHeroStats,
  GameSettings,
  HeroId,
  SaveData,
  SkillId,
  UpgradeStatId,
} from './types';

const STORAGE_KEY = 'shadow_legends_dark_awakening_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  soundVolume: 0.75,
  musicVolume: 0.45,
  vibration: true,
  sensitivity: 1.0,
};

export function createDefaultSave(): SaveData {
  return {
    selectedHero: 'kaelen',
    unlockedHeroes: ['kaelen'],
    level: 1,
    xp: 0,
    coins: 120,
    highestUnlockedMission: 1,
    completedMissions: [],
    statUpgrades: {
      vitality: 0,
      might: 0,
      flow: 0,
      resolve: 0,
    },
    skillRanks: {
      eclipse_wave: 1,
      void_tempest: 1,
      shadow_dash: 0,
      iron_riposte: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      statUpgrades: { ...def.statUpgrades, ...(parsed.statUpgrades ?? {}) },
      skillRanks: { ...def.skillRanks, ...(parsed.skillRanks ?? {}) },
      settings: { ...def.settings, ...(parsed.settings ?? {}) },
      unlockedHeroes:
        Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
          ? parsed.unlockedHeroes
          : def.unlockedHeroes,
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : def.completedMissions,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function xpForNextLevel(level: number): number {
  return Math.round(90 + level * 45 + Math.pow(level, 1.55) * 18);
}

export function applyXpAndRewards(
  save: SaveData,
  gainedXp: number,
  gainedCoins: number,
  completedMissionId?: number
): { nextSave: SaveData; levelsGained: number } {
  let level = save.level;
  let xp = save.xp + Math.max(0, Math.round(gainedXp));
  let levelsGained = 0;

  while (xp >= xpForNextLevel(level) && level < 50) {
    xp -= xpForNextLevel(level);
    level += 1;
    levelsGained += 1;
  }

  const completedMissions = completedMissionId
    ? Array.from(new Set([...save.completedMissions, completedMissionId]))
    : save.completedMissions;

  const highestUnlockedMission = completedMissionId
    ? Math.min(10, Math.max(save.highestUnlockedMission, completedMissionId + 1))
    : save.highestUnlockedMission;

  return {
    nextSave: {
      ...save,
      level,
      xp,
      coins: save.coins + Math.max(0, Math.round(gainedCoins)),
      completedMissions,
      highestUnlockedMission,
    },
    levelsGained,
  };
}

export function getStatUpgradeCost(statId: UpgradeStatId, currentLevel: number): number {
  const info = STAT_UPGRADES.find((s) => s.id === statId);
  const base = info ? info.baseCost : 100;
  return Math.round(base * Math.pow(1.32, currentLevel));
}

export function getSkillActionCost(skillId: SkillId, currentRank: number): number {
  const skill = SKILLS[skillId];
  if (currentRank === 0) return skill.unlockCost;
  return Math.round(skill.upgradeBaseCost * Math.pow(1.42, currentRank - 1));
}

export function computeEffectiveHeroStats(save: SaveData, heroId?: HeroId): EffectiveHeroStats {
  const hero = HEROES[heroId ?? save.selectedHero];
  const lvlBonus = save.level - 1;
  const vit = save.statUpgrades.vitality ?? 0;
  const might = save.statUpgrades.might ?? 0;
  const flow = save.statUpgrades.flow ?? 0;
  const resolve = save.statUpgrades.resolve ?? 0;

  return {
    maxHp: Math.round(hero.baseHp + lvlBonus * 18 + vit * 28),
    maxEnergy: Math.round(100 + flow * 10),
    energyRegen: 9 + flow * 1.35,
    attackDamage: Math.round(hero.baseDamage + lvlBonus * 2.8 + might * 5),
    moveSpeed: hero.baseSpeed,
    critChance: Math.min(0.6, hero.critChance + resolve * 0.015),
    defense: Math.min(0.45, resolve * 0.03),
    attackSpeedMul: hero.attackSpeedMul,
  };
}
