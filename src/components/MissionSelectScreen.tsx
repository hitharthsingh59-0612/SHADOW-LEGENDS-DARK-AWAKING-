import React from 'react';
import { ArrowLeft, CheckCircle2, Lock, Play, Skull } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { MISSIONS } from '../game/data';
import { MissionDefinition, SaveData } from '../game/types';

interface MissionSelectScreenProps {
  save: SaveData;
  onSelectMission: (mission: MissionDefinition) => void;
  onBack: () => void;
}

export const MissionSelectScreen: React.FC<MissionSelectScreenProps> = ({
  save,
  onSelectMission,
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
              Select Mission
            </h1>
            <p className="text-xs text-zinc-400">
              10 Chapters across Ruined Kingdoms, Blood-Moon Forests, Cursed Castles & Abyssal Caverns
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="font-mono-num text-zinc-300">Lv. {save.level}</span>
          <span className="text-zinc-600">·</span>
          <span className="font-mono-num text-amber-300">{save.coins.toLocaleString()} Coins</span>
        </div>
      </div>

      {/* Scrollable 10-Mission Grid */}
      <div className="dark-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MISSIONS.map((m) => {
            const unlocked = m.id <= save.highestUnlockedMission;
            const completed = save.completedMissions.includes(m.id);

            return (
              <div
                key={m.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-zinc-800 bg-[#11131c] hover:border-red-500/45'
                    : 'border-zinc-900 bg-[#0c0d13] opacity-65'
                }`}
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-400">
                    <span>
                      Chapter {String(m.id).padStart(2, '0')} · {m.biomeLabel}
                    </span>
                    {completed ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Cleared
                      </span>
                    ) : !unlocked ? (
                      <span className="flex items-center gap-1 text-zinc-500">
                        <Lock className="h-3.5 w-3.5" />
                        Locked
                      </span>
                    ) : (
                      <span className="font-mono-num text-zinc-300">Rec. Lv.{m.recommendedLevel}</span>
                    )}
                  </div>

                  <h2 className="font-display text-base font-bold text-zinc-100">{m.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{m.objective}</p>

                  {m.bossName && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-red-400">
                      <Skull className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Boss: {m.bossName}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-800/70 pt-3">
                  <div className="font-mono-num text-xs text-zinc-300">
                    <span className="text-amber-300">+{m.rewardCoins} Coins</span>
                    <span className="mx-1.5 text-zinc-600">·</span>
                    <span className="text-cyan-300">+{m.rewardXp} XP</span>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      soundEngine.playUiClick();
                      onSelectMission(m);
                    }}
                    className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                      unlocked
                        ? 'bg-red-600 text-white hover:bg-red-500 active:scale-95'
                        : 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {completed ? 'Replay' : 'Battle'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
