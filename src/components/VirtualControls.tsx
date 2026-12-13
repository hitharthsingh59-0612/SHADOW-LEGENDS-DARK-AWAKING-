import React, { useRef, useState } from 'react';
import { HudSnapshot } from '../game/types';

export interface TouchInputBridge {
  joyX: number;
  joyY: number;
  jumpQueued: boolean;
  attackQueued: boolean;
  heavyQueued: boolean;
  specialQueued: boolean;
  ultimateQueued: boolean;
  dashQueued: boolean;
  blockHeld: boolean;
}

interface VirtualControlsProps {
  bridgeRef: React.MutableRefObject<TouchInputBridge>;
  sensitivity: number;
  accentColor: string;
  hud: HudSnapshot;
  dashUnlocked: boolean;
}

const JOY_BASE_SIZE = 128;
const JOY_MAX_RADIUS = 46;

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  bridgeRef,
  sensitivity,
  accentColor,
  hud,
  dashUnlocked,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});
  const btnPointers = useRef<Record<string, number | null>>({});

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, JOY_MAX_RADIUS);
    const angle = Math.atan2(dy, dx);

    const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: kx, y: ky });

    // Normalized 360-degree analog vector scaled by user sensitivity
    const rawNormX = kx / JOY_MAX_RADIUS;
    const rawNormY = ky / JOY_MAX_RADIUS;
    const mag = Math.hypot(rawNormX, rawNormY);
    if (mag < 0.1) {
      bridgeRef.current.joyX = 0;
      bridgeRef.current.joyY = 0;
    } else {
      const scaledX = Math.max(-1, Math.min(1, rawNormX * sensitivity));
      const scaledY = Math.max(-1, Math.min(1, rawNormY * sensitivity));
      bridgeRef.current.joyX = scaledX;
      bridgeRef.current.joyY = scaledY;
    }
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Fixed center of the stationary outer joystick ring
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenterRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    setJoyActive(true);
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    bridgeRef.current.joyX = 0;
    bridgeRef.current.joyY = 0;
  };

  const bindActionButton = (
    id: string,
    onPress: () => void,
    onRelease?: () => void
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      btnPointers.current[id] = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressedBtns((prev) => ({ ...prev, [id]: true }));
      onPress();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (btnPointers.current[id] !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      btnPointers.current[id] = null;
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onRelease?.();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (btnPointers.current[id] !== e.pointerId) return;
      btnPointers.current[id] = null;
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onRelease?.();
    },
  });

  const specialReady = hud.specialCooldown <= 0.05 && hud.energy >= 25;
  const ultimateReady = hud.ultimateCooldown <= 0.05 && hud.energy >= 70;
  const dashReady = hud.dashCooldown <= 0.05;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6">
      {/* LEFT SIDE: Fixed PPSSPP-style 360 Virtual Analog Joystick (Movement Only) */}
      <div
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerEnd}
        onPointerCancel={handleJoyPointerEnd}
        aria-label="Movement Joystick"
        className="pointer-events-auto touch-control relative flex items-center justify-center rounded-full border-2 border-zinc-400/25 bg-zinc-950/50 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)]"
        style={{
          width: JOY_BASE_SIZE,
          height: JOY_BASE_SIZE,
        }}
      >
        {/* Crosshair guides inside fixed PPSSPP bezel */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-zinc-500/20" />
        <div className="pointer-events-none absolute h-0.5 w-6 bg-zinc-500/20" />
        <div className="pointer-events-none absolute h-6 w-0.5 bg-zinc-500/20" />

        {/* Analog Thumbstick Nub */}
        <div
          className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200/40 bg-zinc-800/90 shadow-lg transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px) scale(${joyActive ? 1.08 : 1})`,
            boxShadow: joyActive ? `0 0 18px ${accentColor}66` : '0 4px 12px rgba(0,0,0,0.7)',
          }}
        >
          <div
            className="h-5 w-5 rounded-full border border-white/25"
            style={{ backgroundColor: joyActive ? accentColor : '#3f3f46' }}
          />
        </div>
      </div>

      {/* RIGHT SIDE: Ergonomic Non-Overlapping Mobile Action Buttons */}
      <div className="pointer-events-none relative h-[204px] w-[256px]">
        {/* Guard / Block (bottom-left of cluster) */}
        <button
          type="button"
          {...bindActionButton(
            'block',
            () => {
              bridgeRef.current.blockHeld = true;
            },
            () => {
              bridgeRef.current.blockHeld = false;
            }
          )}
          aria-label="Guard and Parry"
          className={`pointer-events-auto touch-control absolute bottom-1 left-2 flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border text-[10px] font-bold tracking-wider transition-transform duration-75 ${
            pressedBtns.block
              ? 'scale-95 border-sky-300 bg-sky-500/35 text-white'
              : 'border-zinc-400/35 bg-zinc-950/65 text-zinc-200'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
            <path d="M12 3l7 3v5c0 4.5-3 8.2-7 9.9C8 19.2 5 15.5 5 11V6l7-3z" />
          </svg>
          <span className="mt-0.5 leading-none">GUARD</span>
        </button>

        {/* Dash / Shadow Step (optional unlocked or standard evade) */}
        <button
          type="button"
          {...bindActionButton('dash', () => {
            bridgeRef.current.dashQueued = true;
          })}
          aria-label="Shadow Step Dash"
          className={`pointer-events-auto touch-control absolute bottom-[64px] left-0 flex h-[48px] w-[48px] flex-col items-center justify-center rounded-full border text-[9px] font-bold tracking-wider transition-transform duration-75 ${
            !dashReady
              ? 'border-zinc-700/50 bg-zinc-950/60 text-zinc-500'
              : pressedBtns.dash
              ? 'scale-95 border-white bg-zinc-700 text-white'
              : 'border-zinc-400/35 bg-zinc-950/65 text-zinc-200'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
            <path d="M4 12h12m0 0l-4-4m4 4l-4 4M19 6v12" />
          </svg>
          <span className="mt-0.5 leading-none">{dashUnlocked ? 'STEP' : 'DASH'}</span>
        </button>

        {/* Heavy Attack */}
        <button
          type="button"
          {...bindActionButton('heavy', () => {
            bridgeRef.current.heavyQueued = true;
          })}
          aria-label="Heavy Attack"
          className={`pointer-events-auto touch-control absolute bottom-3 left-[66px] flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold tracking-wider transition-transform duration-75 ${
            pressedBtns.heavy
              ? 'scale-95 border-amber-300 bg-amber-600/45 text-white'
              : 'border-amber-500/50 bg-zinc-950/75 text-amber-200'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
            <path d="M14 4l6 6-10 10H4v-6L14 4z" />
          </svg>
          <span className="mt-0.5 leading-none">HEAVY</span>
        </button>

        {/* Special Skill */}
        <button
          type="button"
          {...bindActionButton('special', () => {
            bridgeRef.current.specialQueued = true;
          })}
          aria-label="Special Skill"
          className={`pointer-events-auto touch-control absolute bottom-[84px] left-[62px] flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border-2 text-[9px] font-bold tracking-wider transition-transform duration-75 ${
            specialReady
              ? pressedBtns.special
                ? 'scale-95 border-white bg-purple-600/60 text-white'
                : 'border-purple-400/70 bg-zinc-950/80 text-purple-200 shadow-[0_0_16px_rgba(168,85,247,0.35)]'
              : 'border-zinc-700/60 bg-zinc-950/70 text-zinc-500'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
            <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
          </svg>
          <span className="mt-0.5 leading-none">
            {hud.specialCooldown > 0.05 ? `${hud.specialCooldown.toFixed(1)}s` : 'SKILL'}
          </span>
        </button>

        {/* Ultimate Attack */}
        <button
          type="button"
          {...bindActionButton('ultimate', () => {
            bridgeRef.current.ultimateQueued = true;
          })}
          aria-label="Ultimate Attack"
          className={`pointer-events-auto touch-control absolute right-2 top-0 flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold tracking-wider transition-transform duration-75 ${
            ultimateReady
              ? pressedBtns.ultimate
                ? 'scale-95 border-white bg-red-600/70 text-white'
                : 'border-red-400 bg-red-950/80 text-red-100 shadow-[0_0_20px_rgba(239,68,68,0.5)]'
              : 'border-zinc-700/60 bg-zinc-950/75 text-zinc-500'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 2v4m0 12v4M2 12h4m12 0h4" />
          </svg>
          <span className="mt-0.5 leading-none">
            {hud.ultimateCooldown > 0.05 ? `${hud.ultimateCooldown.toFixed(0)}s` : 'ULT'}
          </span>
        </button>

        {/* Jump */}
        <button
          type="button"
          {...bindActionButton('jump', () => {
            bridgeRef.current.jumpQueued = true;
          })}
          aria-label="Jump"
          className={`pointer-events-auto touch-control absolute bottom-[94px] right-[72px] flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold tracking-wider transition-transform duration-75 ${
            pressedBtns.jump
              ? 'scale-95 border-emerald-300 bg-emerald-600/40 text-white'
              : 'border-zinc-400/45 bg-zinc-950/75 text-zinc-100'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
            <path d="M12 19V5m0 0l-6 6m6-6l6 6" />
          </svg>
          <span className="mt-0.5 leading-none">JUMP</span>
        </button>

        {/* Primary Normal Attack (Largest thumb anchor) */}
        <button
          type="button"
          {...bindActionButton('attack', () => {
            bridgeRef.current.attackQueued = true;
          })}
          aria-label="Normal Attack"
          className={`pointer-events-auto touch-control absolute bottom-1 right-1 flex h-[80px] w-[80px] flex-col items-center justify-center rounded-full border-2 text-xs font-bold tracking-wider transition-transform duration-75 ${
            pressedBtns.attack
              ? 'scale-95 border-white text-white'
              : 'border-red-500/75 bg-zinc-950/85 text-red-100 shadow-[0_0_22px_rgba(220,38,38,0.3)]'
          }`}
          style={pressedBtns.attack ? { backgroundColor: `${accentColor}aa` } : undefined}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current stroke-2">
            <path d="M18 3l3 3-9 9-3-3 9-9zM9 12l-5 5 2 2 5-5" />
          </svg>
          <span className="mt-0.5 text-[10px] leading-none">ATTACK</span>
        </button>
      </div>
    </div>
  );
};
