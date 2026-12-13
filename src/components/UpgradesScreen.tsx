import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { HEROES, HERO_LIST, SKILL_LIST, STAT_UPGRADES } from '../game/data';
import {
  computeEffectiveHeroStats,
  getSkillActionCost,
  getStatUpgradeCost,
  xpForNextLevel,
} from '../game/storage';
import { HeroDefinition, HeroId, SaveData, SkillId, UpgradeStatId } from '../game/types';

interface UpgradesScreenProps {
  save: SaveData;
  onUpgradeStat: (statId: UpgradeStatId) => void;
  onUpgradeSkill: (skillId: SkillId) => void;
  onSelectHero: (heroId: HeroId) => void;
  onUnlockHero: (hero: HeroDefinition) => void;
  onBack: () => void;
}

type UpgradeTab = 'attributes' | 'skills' | 'heroes';

export const UpgradesScreen: React.FC<UpgradesScreenProps> = ({
  save,
  onUpgradeStat,
  onUpgradeSkill,
  onSelectHero,
  onUnlockHero,
  onBack,
}) => {
  const [tab, setTab] = useState<UpgradeTab>('attributes');
  const hero = HEROES[save.selectedHero];
  const stats = computeEffectiveHeroStats(save);
  const nextXp = xpForNextLevel(save.level);
  const xpPct = Math.min(100, (save.xp / Math.max(1, nextXp)) * 100);

  const getAttributePreview = (statId: UpgradeStatId): string => {
    switch (statId) {
      case 'vitality':
        return `${stats.maxHp} → ${stats.maxHp + 28} HP`;
      case 'might':
        return `${stats.attackDamage} → ${stats.attackDamage + 5} ATK`;
      case 'flow':
        return `${stats.maxEnergy} → ${stats.maxEnergy + 10} EN`;
      case 'resolve':
        return `${Math.round(stats.defense * 100)}% → ${Math.min(45, Math.round(stats.defense * 100) + 3)}% Armor`;
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#090a0f]">
      {/* Header + Character Progression XP Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onBack();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white"
            aria-label="Back to Home"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-display text-lg font-bold tracking-wide text-zinc-100 sm:text-xl">
              Progression & Upgrades
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className="font-semibold text-zinc-200">{hero.name}</span>
              <span>·</span>
              <span className="font-mono-num">Lv. {save.level}</span>
              <span>·</span>
              <span className="font-mono-num">HP {stats.maxHp}</span>
              <span>·</span>
              <span className="font-mono-num">ATK {stats.attackDamage}</span>
              <span>·</span>
              <span className="font-mono-num">Crit {Math.round(stats.critChance * 100)}%</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 text-xs text-zinc-400 md:flex">
            <span>XP</span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full bg-cyan-400" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="font-mono-num text-[11px] text-zinc-300">
              {save.xp}/{nextXp}
            </span>
          </div>

          <div className="font-mono-num text-sm font-bold text-amber-300">
            {save.coins.toLocaleString()} Coins
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex shrink-0 items-center gap-2 border-b border-zinc-800/60 bg-[#0c0e15] px-5 py-2.5 sm:px-8">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            setTab('attributes');
          }}
          className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors ${
            tab === 'attributes'
              ? 'bg-red-600 text-white'
              : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200'
          }`}
        >
          <Swords className="h-3.5 w-3.5" />
          <span>Health & Damage</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            setTab('skills');
          }}
          className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors ${
            tab === 'skills'
              ? 'bg-purple-600 text-white'
              : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Unlock Skills</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            setTab('heroes');
          }}
          className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors ${
            tab === 'heroes'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Unlock Heroes</span>
        </button>
      </div>

      {/* Scrollable Tab Content */}
      <div className="dark-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-8">
        {tab === 'attributes' && (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
            {STAT_UPGRADES.map((u) => {
              const lvl = save.statUpgrades[u.id] ?? 0;
              const maxed = lvl >= u.maxLevel;
              const cost = getStatUpgradeCost(u.id, lvl);
              const canAfford = !maxed && save.coins >= cost;

              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#10121a] p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-zinc-100">{u.name}</h3>
                      <span className="font-mono-num text-xs text-zinc-400">
                        Lv. {lvl}/{u.maxLevel}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-emerald-400">{u.bonusLabel}</span>
                      {!maxed && (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="font-mono-num text-zinc-300">
                            {getAttributePreview(u.id)}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">{u.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playParry(true);
                      onUpgradeStat(u.id);
                    }}
                    className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                      maxed
                        ? 'border border-zinc-800 bg-zinc-900 text-zinc-500'
                        : canAfford
                        ? 'bg-red-600 text-white hover:bg-red-500 active:scale-95'
                        : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                    }`}
                  >
                    <ArrowUpCircle className="h-4 w-4" />
                    {maxed ? 'MAXED' : `${cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'skills' && (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
            {SKILL_LIST.map((skill) => {
              const rank = save.skillRanks[skill.id] ?? 0;
              const locked = rank === 0;
              const maxed = rank >= skill.maxRank;
              const cost = getSkillActionCost(skill.id, rank);
              const canAfford = !maxed && save.coins >= cost;

              return (
                <div
                  key={skill.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#10121a] p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-zinc-100">{skill.name}</h3>
                      <span className="font-mono-num text-xs text-purple-300">
                        {locked ? 'Locked' : `Rank ${rank}/${skill.maxRank}`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {skill.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playSpecial();
                      onUpgradeSkill(skill.id);
                    }}
                    className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-xs font-bold transition-colors ${
                      maxed
                        ? 'border border-zinc-800 bg-zinc-900 text-zinc-500'
                        : canAfford
                        ? locked
                          ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                          : 'bg-purple-600 text-white hover:bg-purple-500'
                        : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                    }`}
                  >
                    {maxed ? 'MAXED' : locked ? `Unlock ${cost}` : `Upgrade ${cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'heroes' && (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3">
            {HERO_LIST.map((h) => {
              const unlocked = save.unlockedHeroes.includes(h.id);
              const selected = save.selectedHero === h.id;
              const eff = computeEffectiveHeroStats(save, h.id);
              const canAfford = save.coins >= h.unlockCost;

              return (
                <div
                  key={h.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    selected
                      ? 'border-red-500/70 bg-[#14121b]'
                      : 'border-zinc-800 bg-[#10121a]'
                  }`}
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-zinc-400">{h.title}</span>
                        <h3 className="font-display text-lg font-bold text-zinc-100">{h.name}</h3>
                      </div>
                      <span className="text-xs font-medium" style={{ color: h.glowColor }}>
                        {h.weaponName}
                      </span>
                    </div>

                    <p className="mb-3 text-xs leading-relaxed text-zinc-400">{h.description}</p>

                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2.5 text-xs">
                      <div>
                        <span className="text-zinc-500">HP</span>
                        <div className="font-mono-num font-bold text-zinc-100">{eff.maxHp}</div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Damage</span>
                        <div className="font-mono-num font-bold text-zinc-100">{eff.attackDamage}</div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Speed</span>
                        <div className="font-mono-num font-bold text-zinc-100">{h.baseSpeed}</div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Crit</span>
                        <div className="font-mono-num font-bold text-zinc-100">
                          {Math.round(eff.critChance * 100)}%
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-zinc-800/80 pt-3">
                    {selected ? (
                      <div className="flex h-10 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-300">
                        <Check className="h-4 w-4" />
                        Active Warrior
                      </div>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          onSelectHero(h.id);
                        }}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-zinc-100 text-xs font-bold text-zinc-950 hover:bg-white"
                      >
                        <Shield className="h-4 w-4" />
                        Equip Hero
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          soundEngine.playVictory();
                          onUnlockHero(h);
                        }}
                        className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                            : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Unlock · {h.unlockCost} Coins
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
