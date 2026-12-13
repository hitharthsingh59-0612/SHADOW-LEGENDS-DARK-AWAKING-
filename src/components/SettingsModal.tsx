import React, { useState } from 'react';
import { ArrowLeft, RotateCcw, Sliders, Volume2 } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
  isOverlay?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetSave,
  onClose,
  isOverlay = false,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...settings, ...patch };
    soundEngine.setVolumes(next.soundVolume, next.musicVolume);
    onUpdateSettings(next);
  };

  const qualities: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
    { id: 'low', label: 'Low', desc: 'Best FPS on low-end Android' },
    { id: 'medium', label: 'Medium', desc: 'Balanced parallax & particles' },
    { id: 'high', label: 'High', desc: 'Full glow, parallax & embers' },
  ];

  return (
    <div
      className={`${
        isOverlay ? 'fixed inset-0 z-40 bg-black/80 p-4 flex items-center justify-center' : 'flex h-full w-full flex-col bg-[#090a0f]'
      }`}
    >
      <div
        className={`${
          isOverlay
            ? 'w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-zinc-800 bg-[#10121a] shadow-2xl overflow-hidden'
            : 'flex h-full w-full flex-col'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-800/80 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onClose();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-lg font-bold tracking-wide text-zinc-100 sm:text-xl">
                Settings
              </h1>
              <p className="text-xs text-zinc-400">
                Graphics quality, audio levels, haptics & touch sensitivity
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="dark-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-8">
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
            {/* Graphics Quality */}
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Sliders className="h-4 w-4 text-red-400" />
                <span>Graphics Quality</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {qualities.map((q) => {
                  const active = settings.quality === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        update({ quality: q.id });
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-red-500 bg-red-600/15 text-white'
                          : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-sm font-bold">{q.label}</div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">{q.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Audio Controls */}
            <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#11131c] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Volume2 className="h-4 w-4 text-amber-400" />
                <span>Audio</span>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-300">
                  <span>Sound Effects Volume</span>
                  <span className="font-mono-num">{Math.round(settings.soundVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.soundVolume}
                  onChange={(e) => update({ soundVolume: parseFloat(e.target.value) })}
                  className="w-full accent-red-500"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-300">
                  <span>Music Volume</span>
                  <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => update({ musicVolume: parseFloat(e.target.value) })}
                  className="w-full accent-red-500"
                />
              </div>
            </div>

            {/* Controls & Haptics */}
            <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#11131c] p-4">
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-300">
                  <span>Joystick Control Sensitivity</span>
                  <span className="font-mono-num">{settings.sensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => update({ sensitivity: parseFloat(e.target.value) })}
                  className="w-full accent-red-500"
                />
              </div>

              <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3">
                <div>
                  <div className="text-sm font-medium text-zinc-100">Combat Vibration</div>
                  <div className="text-xs text-zinc-400">
                    Haptic feedback on heavy blows, parries, and ultimates
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    update({ vibration: !settings.vibration });
                  }}
                  className={`h-9 min-w-[68px] rounded-lg px-3 text-xs font-bold transition-colors ${
                    settings.vibration
                      ? 'bg-emerald-600 text-white'
                      : 'border border-zinc-700 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {settings.vibration ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Save Reset (only outside active combat) */}
            {!isOverlay && (
              <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-200">Reset Progress</div>
                  <div className="text-xs text-zinc-500">
                    Clears unlocked heroes, coins, upgrades, and mission progress
                  </div>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 px-3 text-xs font-semibold text-red-400 hover:bg-red-950/60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetSave();
                        setConfirmReset(false);
                      }}
                      className="h-9 rounded-lg bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-500"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="h-9 rounded-lg border border-zinc-700 px-3 text-xs text-zinc-300"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
