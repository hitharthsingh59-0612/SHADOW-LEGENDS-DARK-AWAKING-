import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Skull,
  Smartphone,
  Trophy,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { HEROES } from '../game/data';
import { GameEngine, LOGICAL_HEIGHT } from '../game/engine';
import { renderWorld } from '../game/renderer';
import { HudSnapshot, InputState, MissionDefinition, SaveData } from '../game/types';
import { TouchInputBridge, VirtualControls } from './VirtualControls';

interface GameCanvasViewProps {
  mission: MissionDefinition;
  save: SaveData;
  onMissionComplete: (result: {
    victory: boolean;
    coinsEarned: number;
    xpEarned: number;
    kills: number;
  }) => void;
  onNextMission: () => void;
  onOpenSettings: () => void;
  onOpenUpgrades: () => void;
  onExitToMenu: () => void;
  hasNextMission: boolean;
}

export const GameCanvasView: React.FC<GameCanvasViewProps> = ({
  mission,
  save,
  onMissionComplete,
  onNextMission,
  onOpenSettings,
  onOpenUpgrades,
  onExitToMenu,
  hasNextMission,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveRef = useRef<SaveData>(save);
  const onCompleteRef = useRef(onMissionComplete);

  useEffect(() => {
    saveRef.current = save;
    engineRef.current?.updateSettings(save);
  }, [save]);

  useEffect(() => {
    onCompleteRef.current = onMissionComplete;
  }, [onMissionComplete]);

  const touchBridgeRef = useRef<TouchInputBridge>({
    joyX: 0,
    joyY: 0,
    jumpQueued: false,
    attackQueued: false,
    heavyQueued: false,
    specialQueued: false,
    ultimateQueued: false,
    dashQueued: false,
    blockHeld: false,
  });

  const keysHeldRef = useRef<Set<string>>(new Set());
  const keyQueueRef = useRef({
    jump: false,
    attack: false,
    heavy: false,
    special: false,
    ultimate: false,
    dash: false,
  });

  const [runSeed, setRunSeed] = useState(0);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 768
  );
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);
  const pinchDistRef = useRef<number | null>(null);
  const [missionResult, setMissionResult] = useState<{
    victory: boolean;
    coinsEarned: number;
    xpEarned: number;
    kills: number;
    bossSlain: HudSnapshot['bossSlain'];
  } | null>(null);

  const hero = HEROES[save.selectedHero];

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hp: 200,
    maxHp: 200,
    energy: 100,
    maxEnergy: 100,
    comboCount: 0,
    comboTimer: 0,
    waveIndex: 1,
    totalWaves: mission.waves.length,
    enemiesRemaining: 0,
    coinsEarned: 0,
    xpEarned: 0,
    kills: 0,
    specialCooldown: 0,
    specialMaxCooldown: 3.5,
    ultimateCooldown: 0,
    ultimateMaxCooldown: 10,
    dashCooldown: 0,
    dashMaxCooldown: 1.0,
    bannerText: null,
    zoom: 1.0,
    bossSlain: null,
    boss: null,
    status: 'playing',
  }));

  useEffect(() => {
    setMissionResult(null);
    const engine = new GameEngine(mission, saveRef.current, (res) => {
      const snap = engineRef.current?.getHudSnapshot();
      setMissionResult({ ...res, bossSlain: snap?.bossSlain ?? null });
      onCompleteRef.current(res);
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());
    soundEngine.startMusic(true);

    // Attempt horizontal landscape lock where supported (Android WebView / Chrome)
    try {
      const ori = (screen as unknown as { orientation?: { lock?: (m: string) => Promise<void> } }).orientation;
      ori?.lock?.('landscape').catch(() => {});
    } catch {
      // Ignore unsupported orientation lock
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const handleResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 768);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, saveRef.current.settings.quality === 'low' ? 1 : 1.75);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas && engineRef.current) {
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 16 / 9;
        const logicalWidth = LOGICAL_HEIGHT * aspect;

        // Combine touch bridge + keyboard cleanly
        const held = keysHeldRef.current;
        const bridge = touchBridgeRef.current;
        const kQueue = keyQueueRef.current;

        let kbX = 0;
        if (held.has('ArrowLeft') || held.has('KeyA')) kbX -= 1;
        if (held.has('ArrowRight') || held.has('KeyD')) kbX += 1;
        let kbY = 0;
        if (held.has('ArrowDown') || held.has('KeyS')) kbY += 1;

        const moveX = Math.abs(bridge.joyX) > 0.05 ? bridge.joyX : kbX;
        const moveY = Math.abs(bridge.joyY) > 0.05 ? bridge.joyY : kbY;

        const input: InputState = {
          moveX,
          moveY,
          jumpJustPressed: bridge.jumpQueued || kQueue.jump,
          attackJustPressed: bridge.attackQueued || kQueue.attack,
          heavyJustPressed: bridge.heavyQueued || kQueue.heavy,
          specialJustPressed: bridge.specialQueued || kQueue.special,
          ultimateJustPressed: bridge.ultimateQueued || kQueue.ultimate,
          dashJustPressed: bridge.dashQueued || kQueue.dash,
          blockHeld: bridge.blockHeld || held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyS') || held.has('ArrowDown'),
        };

        // Reset edge-triggered inputs
        bridge.jumpQueued = false;
        bridge.attackQueued = false;
        bridge.heavyQueued = false;
        bridge.specialQueued = false;
        bridge.ultimateQueued = false;
        bridge.dashQueued = false;
        kQueue.jump = false;
        kQueue.attack = false;
        kQueue.heavy = false;
        kQueue.special = false;
        kQueue.ultimate = false;
        kQueue.dash = false;

        engineRef.current.step(rawDt, logicalWidth, input);

        if (ctx) {
          const scale = canvas.height / LOGICAL_HEIGHT;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          renderWorld(ctx, logicalWidth, engineRef.current.getRenderState());
        }

        hudTimer += rawDt;
        if (hudTimer >= 0.05) {
          hudTimer = 0;
          setHud(engineRef.current.getHudSnapshot());
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      soundEngine.stopMusic();
    };
  }, [mission, runSeed]);

  // Keyboard support + blur clearing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      keysHeldRef.current.add(e.code);

      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        keyQueueRef.current.jump = true;
      } else if (e.code === 'KeyJ' || e.code === 'KeyZ') {
        keyQueueRef.current.attack = true;
      } else if (e.code === 'KeyK' || e.code === 'KeyX') {
        keyQueueRef.current.heavy = true;
      } else if (e.code === 'KeyU' || e.code === 'KeyC') {
        keyQueueRef.current.special = true;
      } else if (e.code === 'KeyI' || e.code === 'KeyV') {
        keyQueueRef.current.ultimate = true;
      } else if (e.code === 'KeyL' || e.code === 'KeyE') {
        keyQueueRef.current.dash = true;
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (engineRef.current) {
          const paused = engineRef.current.getStatus() === 'paused';
          engineRef.current.setPaused(!paused);
          setHud(engineRef.current.getHudSnapshot());
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      touchBridgeRef.current.joyX = 0;
      touchBridgeRef.current.joyY = 0;
      touchBridgeRef.current.blockHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const togglePause = () => {
    if (!engineRef.current) return;
    soundEngine.playUiClick();
    const isPaused = engineRef.current.getStatus() === 'paused';
    engineRef.current.setPaused(!isPaused);
    setHud(engineRef.current.getHudSnapshot());
  };

  const handleRestart = () => {
    soundEngine.playUiClick();
    setRunSeed((s) => s + 1);
  };

  const adjustZoom = (delta: number) => {
    if (!engineRef.current) return;
    soundEngine.playUiClick();
    engineRef.current.adjustUserZoom(delta);
    setHud(engineRef.current.getHudSnapshot());
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!engineRef.current) return;
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    engineRef.current.adjustUserZoom(delta);
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && pinchDistRef.current !== null && engineRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const nextDist = Math.hypot(dx, dy);
      const diff = (nextDist - pinchDistRef.current) * 0.003;
      engineRef.current.adjustUserZoom(diff);
      pinchDistRef.current = nextDist;
    }
  };

  const handleCanvasTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));

  return (
    <div
      onWheel={handleWheelZoom}
      className="relative h-full w-full overflow-hidden bg-[#08090d]"
    >
      {/* Isolated 60fps Canvas with Pinch-to-Zoom support */}
      <canvas
        ref={canvasRef}
        onTouchStart={handleCanvasTouchStart}
        onTouchMove={handleCanvasTouchMove}
        onTouchEnd={handleCanvasTouchEnd}
        className="block h-full w-full"
      />

      {/* Unobtrusive Top HUD Overlay (pointer-events-none wrapper) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 pt-3 sm:px-6 sm:pt-4">
        {/* Top-Left: Hero Health, Energy & Combo */}
        <div className="flex flex-col gap-1.5 min-w-[190px] sm:min-w-[240px]">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
            <span className="font-display tracking-wide text-zinc-100">
              {hero.name} <span className="text-zinc-400 font-sans">Lv.{save.level}</span>
            </span>
            <span className="font-mono-num text-[11px] text-zinc-300">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-sm border border-zinc-700/70 bg-zinc-950/80">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${hpPct}%`,
                background: `linear-gradient(90deg, #991b1b, ${hero.accentColor})`,
              }}
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-sm border border-zinc-700/60 bg-zinc-950/80">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-cyan-400 transition-all duration-75"
                style={{ width: `${enPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-cyan-300">{hud.energy} EN</span>
          </div>

          {hud.comboCount > 1 && (
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-extrabold text-amber-400 drop-shadow-[0_2px_8px_rgba(245,158,11,0.5)]">
                {hud.comboCount}x
              </span>
              <span className="text-[11px] font-semibold tracking-wider text-amber-200/90">
                COMBO
              </span>
            </div>
          )}
        </div>

        {/* Top-Center: Large Boss Health Bar OR Mission Wave Info */}
        <div className="flex flex-1 max-w-lg flex-col items-center">
          {hud.boss ? (
            <div className="w-full rounded-lg border border-red-900/60 bg-zinc-950/75 px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Skull className="h-4 w-4 shrink-0 text-red-400" />
                  <span className="font-display truncate text-sm font-bold text-red-100 sm:text-base">
                    {hud.boss.name}
                  </span>
                  <span className="hidden truncate text-xs text-zinc-400 md:inline">
                    · {hud.boss.title}
                  </span>
                </div>
                <span className="font-mono-num shrink-0 text-xs font-semibold text-red-300">
                  Phase {hud.boss.phase}/{hud.boss.maxPhases}
                  {hud.boss.phase >= 2 ? ' · ENRAGED' : ''} · {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="relative h-4 w-full overflow-hidden rounded-sm border border-red-500/50 bg-zinc-900">
                {/* Delayed damage trail bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-amber-200/65 transition-all duration-300"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  }}
                />
                {/* Main Boss HP fill */}
                <div
                  className="relative h-full bg-gradient-to-r from-red-800 via-red-500 to-amber-500 transition-all duration-75"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  }}
                />
                {/* Phase Threshold Markers */}
                {hud.boss.maxPhases === 2 && (
                  <div className="absolute inset-y-0 left-1/2 w-0.5 bg-zinc-950/90" />
                )}
                {hud.boss.maxPhases === 3 && (
                  <>
                    <div className="absolute inset-y-0 left-[33.3%] w-0.5 bg-zinc-950/90" />
                    <div className="absolute inset-y-0 left-[66.6%] w-0.5 bg-zinc-950/90" />
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center">
              <div className="font-display text-xs font-bold tracking-wider text-zinc-200 sm:text-sm">
                {mission.title}
              </div>
              <div className="font-mono-num text-[11px] text-zinc-400">
                Wave {hud.waveIndex}/{hud.totalWaves} · Foes Left: {hud.enemiesRemaining}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Zoom Controls, Coins + Pause Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Camera Zoom Controls */}
          <div className="pointer-events-auto flex items-center rounded-lg border border-zinc-700/70 bg-zinc-950/80">
            <button
              type="button"
              onClick={() => adjustZoom(-0.15)}
              aria-label="Zoom Out"
              className="flex h-10 w-9 items-center justify-center text-zinc-300 hover:text-white active:scale-95"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!engineRef.current) return;
                soundEngine.playUiClick();
                engineRef.current.setUserZoom(1.0);
                setHud(engineRef.current.getHudSnapshot());
              }}
              aria-label="Reset Camera Zoom"
              className="font-mono-num hidden h-10 px-1.5 text-[11px] font-semibold text-zinc-300 hover:text-white sm:flex sm:items-center"
            >
              {hud.zoom.toFixed(1)}x
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(0.15)}
              aria-label="Zoom In"
              className="flex h-10 w-9 items-center justify-center text-zinc-300 hover:text-white active:scale-95"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden text-right md:block">
            <div className="font-mono-num text-xs font-semibold text-amber-300">
              +{hud.coinsEarned} Coins
            </div>
            <div className="font-mono-num text-[10px] text-zinc-400">
              {hud.kills} Defeated
            </div>
          </div>
          <button
            type="button"
            onClick={togglePause}
            aria-label="Pause Game"
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-700/70 bg-zinc-950/80 text-zinc-200 hover:border-red-500/60 hover:text-white active:scale-95 transition-all"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Wave / Boss / Ultimate Event Banner */}
      {hud.bannerText && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-20 flex justify-center px-4">
          <div className="border-y border-red-500/40 bg-zinc-950/75 px-8 py-2 text-center shadow-lg">
            <span className="font-display text-base font-bold tracking-widest text-zinc-100 sm:text-xl">
              {hud.bannerText}
            </span>
          </div>
        </div>
      )}

      {/* Keyboard hint strip on desktop (unobtrusive bottom center) */}
      <div className="pointer-events-none fixed bottom-2 left-1/2 z-10 hidden -translate-x-1/2 text-[11px] text-zinc-500 lg:block">
        A/D Move · Space Jump · J Attack · K Heavy · U Skill · I Ultimate · S/Shift Guard · Esc Pause
      </div>

      {/* Mobile Touch Controls (Left Joystick + Right Combat Cluster) */}
      {hud.status === 'playing' && (
        <VirtualControls
          bridgeRef={touchBridgeRef}
          sensitivity={save.settings.sensitivity}
          accentColor={hero.accentColor}
          hud={hud}
          dashUnlocked={(save.skillRanks.shadow_dash || 0) > 0}
        />
      )}

      {/* PAUSE MODAL */}
      {hud.status === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-[#10121a] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-zinc-100">Battle Paused</h2>
              <button
                type="button"
                onClick={togglePause}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 font-semibold text-white hover:bg-red-500"
              >
                <Play className="h-4 w-4" />
                Resume Battle
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 font-medium text-zinc-200 hover:border-zinc-500"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Mission
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onOpenSettings();
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 font-medium text-zinc-200 hover:border-zinc-500"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onExitToMenu();
                }}
                className="flex h-11 items-center justify-center rounded-lg border border-zinc-800 bg-transparent px-4 text-sm font-medium text-zinc-400 hover:text-zinc-200"
              >
                Return to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {missionResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#10121a] p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-3">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-lg border ${
                  missionResult.victory
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                    : 'border-red-500/40 bg-red-500/15 text-red-400'
                }`}
              >
                {missionResult.victory ? (
                  <Trophy className="h-6 w-6" />
                ) : (
                  <ShieldAlert className="h-6 w-6" />
                )}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-100">
                  {missionResult.victory ? 'Mission Cleared' : 'Shadow Fallen'}
                </h2>
                <p className="text-xs text-zinc-400">
                  {mission.title} · {mission.biomeLabel}
                </p>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4 text-center">
              <div>
                <div className="text-[11px] text-zinc-400">Coins Earned</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-amber-400">
                  +{missionResult.coinsEarned}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">XP Gained</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-cyan-300">
                  +{missionResult.xpEarned}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400">Foes Slain</div>
                <div className="font-mono-num mt-1 text-lg font-bold text-zinc-100">
                  {missionResult.kills}
                </div>
              </div>
            </div>

            {missionResult.victory && missionResult.bossSlain && (
              <div className="mb-5 flex items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Skull className="h-4 w-4 text-amber-400" />
                  <div>
                    <div className="font-semibold text-amber-200">
                      Boss Defeated: {missionResult.bossSlain.name}
                    </div>
                    <div className="text-[11px] text-amber-200/70">
                      {missionResult.bossSlain.title}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-right font-bold text-amber-300">
                  +{missionResult.bossSlain.bountyCoins} Bounty
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {missionResult.victory && hasNextMission ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    onNextMission();
                  }}
                  className="flex h-11 flex-1 items-center justify-center rounded-lg bg-red-600 px-4 font-semibold text-white hover:bg-red-500"
                >
                  Next Mission
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 font-semibold text-white hover:bg-red-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  Play Again
                </button>
              )}

              {!missionResult.victory && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    onOpenUpgrades();
                  }}
                  className="flex h-11 flex-1 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 font-semibold text-amber-300 hover:bg-amber-500/20"
                >
                  Upgrades
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onExitToMenu();
                }}
                className="flex h-11 flex-1 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 px-4 font-medium text-zinc-200 hover:border-zinc-500"
              >
                Home Menu
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Portrait-to-Landscape Helper Prompt on Mobile Devices */}
      {isPortrait && !dismissPortraitHint && hud.status === 'playing' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-6">
          <div className="max-w-xs rounded-xl border border-zinc-800 bg-[#10121a] p-6 text-center shadow-2xl">
            <Smartphone className="mx-auto mb-3 h-10 w-10 -rotate-90 text-red-400" />
            <h3 className="font-display text-lg font-bold text-zinc-100">
              Rotate to Landscape
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Shadow Legends: Dark Awakening is designed for 16:9 horizontal gameplay with dual-thumb mobile controls.
            </p>
            <button
              type="button"
              onClick={() => setDismissPortraitHint(true)}
              className="mt-4 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
            >
              Continue Anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
