import React, { useState } from 'react';
import { Compass, Play, Settings, Shield, Sparkles, Swords } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { HEROES } from '../game/data';
import { xpForNextLevel } from '../game/storage';
import { SaveData } from '../game/types';

interface HomeScreenProps {
  save: SaveData;
  onPlay: () => void;
  onHeroes: () => void;
  onMissions: () => void;
  onUpgrades: () => void;
  onSettings: () => void;
}

const KEY_ART_SRC = '/src/assets/images/title_dark_awakening_1797175066745.jpg';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  save,
  onPlay,
  onHeroes,
  onMissions,
  onUpgrades,
  onSettings,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const hero = HEROES[save.selectedHero];
  const nextXp = xpForNextLevel(save.level);

  const handleNav = (fn: () => void) => {
    soundEngine.playUiClick();
    soundEngine.startMusic(false);
    fn();
  };

  return (
    <div className="relative flex h-full w-full items-center overflow-hidden bg-[#08090d]">
      {/* Key-Art 16:9 Backdrop with Styled Fallback */}
      {!imgFailed ? (
        <img
          src={KEY_ART_SRC}
          alt="Shadow warrior overlooking ruined gothic citadel under a blood-moon eclipse"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 35%, rgba(185,28,28,0.35), rgba(15,12,24,0.92) 55%, #07080c 100%)',
          }}
        />
      )}

      {/* Measured Contrast Scrim for crisp left-side legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07080d]/95 via-[#07080d]/70 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07080d]/85 via-transparent to-[#07080d]/40" />

      {/* Subtle drifting ash embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[12, 26, 42, 58, 74, 88].map((leftPct, i) => (
          <span
            key={leftPct}
            className="animate-ember absolute bottom-0 h-1.5 w-1.5 rounded-full bg-red-400/70"
            style={{
              left: `${leftPct}%`,
              animationDelay: `${i * 0.9}s`,
              animationDuration: `${4.8 + (i % 3) * 1.1}s`,
            }}
          />
        ))}
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 flex h-full w-full max-w-6xl flex-col justify-between px-6 py-5 sm:px-10 sm:py-8">
        {/* Top unboxed status summary */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-zinc-300 sm:text-sm">
            <span className="font-semibold text-zinc-100">{hero.name}</span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-num text-zinc-200">Lv. {save.level}</span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-num text-amber-300">{save.coins.toLocaleString()} Coins</span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-num text-zinc-400">
              {save.completedMissions.length}/10 Missions Cleared
            </span>
          </div>

          <div className="hidden items-center gap-2 text-xs text-zinc-400 sm:flex">
            <span>XP</span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-red-500"
                style={{ width: `${Math.min(100, (save.xp / nextXp) * 100)}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px]">{save.xp}/{nextXp}</span>
          </div>
        </div>

        {/* Center Left: Bespoke SVG Title Lockup + Menu Buttons */}
        <div className="my-auto max-w-md">
          {/* Bespoke Inline SVG Title Emblem & Lockup */}
          <div className="mb-5">
            <svg
              viewBox="0 0 420 96"
              className="w-full max-w-[380px] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
              role="img"
              aria-label="Shadow Legends: Dark Awakening"
            >
              <defs>
                <linearGradient id="bladeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f4f4f5" />
                  <stop offset="65%" stopColor="#fca5a5" />
                  <stop offset="100%" stopColor="#ef4444" />
                </linearGradient>
              </defs>
              {/* Crescent eclipse mark */}
              <circle cx="24" cy="36" r="16" fill="#dc2626" opacity="0.88" />
              <circle cx="29" cy="33" r="13" fill="#090a0f" />
              <path d="M8 58 L395 58" stroke="url(#bladeGrad)" strokeWidth="1.5" opacity="0.65" />
              <text
                x="50"
                y="45"
                fill="url(#bladeGrad)"
                fontFamily="Cinzel, Georgia, serif"
                fontWeight="800"
                fontSize="31"
                letterSpacing="2"
              >
                SHADOW LEGENDS
              </text>
              <text
                x="52"
                y="80"
                fill="#fca5a5"
                fontFamily="Cinzel, Georgia, serif"
                fontWeight="600"
                fontSize="15"
                letterSpacing="5.5"
              >
                DARK AWAKENING
              </text>
            </svg>
          </div>

          {/* 5 Required Home Screen Menu Buttons */}
          <div className="flex flex-col gap-2.5 max-w-[310px]">
            <button
              type="button"
              onClick={() => handleNav(onPlay)}
              className="group flex h-12 items-center justify-between rounded-lg bg-red-600 px-5 font-semibold text-white shadow-[0_8px_28px_rgba(220,38,38,0.4)] transition-all duration-150 hover:bg-red-500 active:scale-[0.98]"
            >
              <span className="font-display text-base tracking-wider">PLAY</span>
              <Play className="h-5 w-5 fill-current transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleNav(onHeroes)}
                className="flex h-11 items-center gap-2.5 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-4 text-sm font-semibold text-zinc-100 transition-colors hover:border-red-500/60 hover:bg-zinc-900"
              >
                <Shield className="h-4 w-4 text-red-400" />
                <span>HEROES</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav(onMissions)}
                className="flex h-11 items-center gap-2.5 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-4 text-sm font-semibold text-zinc-100 transition-colors hover:border-red-500/60 hover:bg-zinc-900"
              >
                <Compass className="h-4 w-4 text-amber-400" />
                <span>MISSIONS</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav(onUpgrades)}
                className="flex h-11 items-center gap-2.5 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-4 text-sm font-semibold text-zinc-100 transition-colors hover:border-red-500/60 hover:bg-zinc-900"
              >
                <Sparkles className="h-4 w-4 text-purple-400" />
                <span>UPGRADES</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav(onSettings)}
                className="flex h-11 items-center gap-2.5 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-4 text-sm font-semibold text-zinc-100 transition-colors hover:border-red-500/60 hover:bg-zinc-900"
              >
                <Settings className="h-4 w-4 text-zinc-400" />
                <span>SETTINGS</span>
              </button>
            </div>
          </div>
        </div>

        {/* Single flat control hint line */}
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Swords className="h-3.5 w-3.5 text-red-400" />
          <span>
            Touch Virtual Joystick & Combat Cluster · Keyboard A/D Move · Space Jump · J/K Attack · U/I Skills
          </span>
        </div>
      </div>
    </div>
  );
};
