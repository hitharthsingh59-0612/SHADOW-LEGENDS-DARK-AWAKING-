import React from 'react';
import { ArrowLeft, Check, Lock, Shield } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { HERO_LIST } from '../game/data';
import { computeEffectiveHeroStats } from '../game/storage';
import { HeroDefinition, HeroId, SaveData } from '../game/types';

interface HeroesScreenProps {
  save: SaveData;
  onSelectHero: (heroId: HeroId) => void;
  onUnlockHero: (hero: HeroDefinition) => void;
  onBack: () => void;
}

export const HeroesScreen: React.FC<HeroesScreenProps> = ({
  save,
  onSelectHero,
  onUnlockHero,
  onBack,
}) => {
  return (
    <div className="flex h-full w-full flex-col bg-[#090a0f]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-800/80 px-5 py-3.5 sm:px-8">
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
              Shadow Warriors
            </h1>
            <p className="text-xs text-zinc-400">
              Choose or unlock original heroes with distinct weapons, speed, and combat styles
            </p>
          </div>
        </div>

        <div className="font-mono-num text-xs font-semibold text-amber-300 sm:text-sm">
          {save.coins.toLocaleString()} Coins
        </div>
      </div>

      {/* Hero Cards */}
      <div className="dark-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-8">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3">
          {HERO_LIST.map((hero) => {
            const unlocked = save.unlockedHeroes.includes(hero.id);
            const selected = save.selectedHero === hero.id;
            const effective = computeEffectiveHeroStats(save, hero.id);
            const canAfford = save.coins >= hero.unlockCost;

            return (
              <div
                key={hero.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  selected
                    ? 'border-red-500/70 bg-[#14121b]'
                    : 'border-zinc-800 bg-[#10121a]'
                }`}
              >
                <div>
                  {/* Stylized Stickman Silhouette SVG Emblem */}
                  <div className="mb-4 flex items-center justify-between">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950"
                      style={{ boxShadow: `inset 0 0 24px ${hero.accentColor}28` }}
                    >
                      <svg viewBox="0 0 64 64" className="h-12 w-12">
                        <path
                          d="M12 24 Q20 18 28 24"
                          stroke={hero.scarfColor}
                          strokeWidth="4"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <circle cx="32" cy="18" r="7" fill="#09090b" stroke={hero.accentColor} strokeWidth="2" />
                        <path d="M33 17 L38 16" stroke={hero.glowColor} strokeWidth="2" strokeLinecap="round" />
                        <path
                          d="M32 25 L32 41 M32 41 L24 55 M32 41 L40 55 M32 29 L45 34 M32 29 L22 36"
                          stroke={hero.accentColor}
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M44 35 L58 14"
                          stroke={hero.glowColor}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-zinc-400">{hero.title}</span>
                      <h2 className="font-display text-xl font-bold text-zinc-100">{hero.name}</h2>
                      <div className="text-[11px] font-medium" style={{ color: hero.glowColor }}>
                        {hero.weaponName}
                      </div>
                    </div>
                  </div>

                  <p className="mb-4 text-xs leading-relaxed text-zinc-400">{hero.description}</p>

                  {/* Stats breakdown */}
                  <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
                    <div>
                      <span className="text-zinc-500">Health</span>
                      <div className="font-mono-num font-bold text-zinc-100">{effective.maxHp}</div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Attack</span>
                      <div className="font-mono-num font-bold text-zinc-100">{effective.attackDamage}</div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Speed</span>
                      <div className="font-mono-num font-bold text-zinc-100">{hero.baseSpeed}</div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Crit Chance</span>
                      <div className="font-mono-num font-bold text-zinc-100">
                        {Math.round(effective.critChance * 100)}%
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-zinc-400">
                    <div>
                      <span className="font-semibold text-purple-300">Special:</span> {hero.specialName}
                    </div>
                    <div>
                      <span className="font-semibold text-red-300">Ultimate:</span> {hero.ultimateName}
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-zinc-800/80">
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
                        onSelectHero(hero.id);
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
                        onUnlockHero(hero);
                      }}
                      className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors ${
                        canAfford
                          ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                          : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Unlock · {hero.unlockCost} Coins
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
