import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Hand, Volume2 } from 'lucide-react';
import { MobileInputState } from '../game/CityEngine';

interface MobileControlsProps {
  inVehicle: boolean;
  hasPrompt: boolean;
  onInput: (partial: Partial<MobileInputState>) => void;
  onInteract: () => void;
  onHorn: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  inVehicle,
  hasPrompt,
  onInput,
  onInteract,
  onHorn,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [runToggle, setRunToggle] = useState(false);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onInput({
      moveX: dx / maxR,
      moveY: -dy / maxR,
    });
  };

  const resetJoy = () => {
    setKnob({ x: 0, y: 0 });
    onInput({ moveX: 0, moveY: 0 });
  };

  if (inVehicle) {
    return (
      <div className="fixed inset-x-0 bottom-20 z-20 pointer-events-none px-4 flex items-end justify-between">
        {/* Left: Steering Buttons */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            aria-label="Steer Left"
            onPointerDown={() => onInput({ steer: 1 })}
            onPointerUp={() => onInput({ steer: 0 })}
            onPointerLeave={() => onInput({ steer: 0 })}
            onPointerCancel={() => onInput({ steer: 0 })}
            className="w-16 h-16 rounded-2xl bg-slate-950/85 border-2 border-slate-600 text-slate-100 active:bg-amber-500 active:text-slate-950 flex items-center justify-center shadow-lg touch-none"
          >
            <ArrowLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            aria-label="Steer Right"
            onPointerDown={() => onInput({ steer: -1 })}
            onPointerUp={() => onInput({ steer: 0 })}
            onPointerLeave={() => onInput({ steer: 0 })}
            onPointerCancel={() => onInput({ steer: 0 })}
            className="w-16 h-16 rounded-2xl bg-slate-950/85 border-2 border-slate-600 text-slate-100 active:bg-amber-500 active:text-slate-950 flex items-center justify-center shadow-lg touch-none"
          >
            <ArrowRight className="w-7 h-7" />
          </button>
        </div>

        {/* Right: Exit, Horn, Handbrake, Brake/Reverse, Accelerator */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Horn"
              onClick={onHorn}
              className="px-3 h-11 rounded-xl bg-slate-950/85 border border-slate-600 text-slate-200 text-xs font-bold flex items-center gap-1"
            >
              <Volume2 className="w-4 h-4 text-amber-400" />
              Horn
            </button>
            <button
              type="button"
              aria-label="Exit Vehicle"
              onClick={onInteract}
              className="px-3.5 h-11 rounded-xl bg-rose-600/90 border border-rose-400 text-white text-xs font-bold"
            >
              Exit
            </button>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-label="Handbrake"
              onPointerDown={() => onInput({ handbrake: true })}
              onPointerUp={() => onInput({ handbrake: false })}
              onPointerLeave={() => onInput({ handbrake: false })}
              className="w-12 h-14 rounded-xl bg-slate-950/85 border border-amber-500/80 text-amber-300 text-xs font-black touch-none"
            >
              HB
            </button>
            <button
              type="button"
              aria-label="Brake or Reverse"
              onPointerDown={() => onInput({ brake: 1 })}
              onPointerUp={() => onInput({ brake: 0 })}
              onPointerLeave={() => onInput({ brake: 0 })}
              className="w-14 h-16 rounded-2xl bg-rose-950/90 border-2 border-rose-500 text-rose-200 text-xs font-black touch-none"
            >
              BRK
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={() => onInput({ throttle: 1 })}
              onPointerUp={() => onInput({ throttle: 0 })}
              onPointerLeave={() => onInput({ throttle: 0 })}
              className="w-16 h-20 rounded-2xl bg-emerald-900/90 border-2 border-emerald-400 text-emerald-100 text-sm font-black touch-none"
            >
              GAS
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-5 z-20 pointer-events-none px-5 flex items-end justify-between">
      {/* Virtual Analog Joystick */}
      <div
        ref={joyRef}
        aria-label="Movement Joystick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0) handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerUp={resetJoy}
        onPointerCancel={resetJoy}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/75 border-2 border-slate-600/85 flex items-center justify-center touch-none shadow-xl"
      >
        <div
          className="w-12 h-12 rounded-full bg-amber-400/90 border-2 border-white shadow-md pointer-events-none"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Action Cluster: Run, Crouch, Jump, Interact */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5">
        <button
          type="button"
          aria-label="Toggle Run"
          onClick={() => {
            const next = !runToggle;
            setRunToggle(next);
            onInput({ run: next });
          }}
          className={`w-14 h-14 rounded-2xl border-2 font-bold text-xs flex flex-col items-center justify-center shadow-lg ${
            runToggle
              ? 'bg-amber-500 border-amber-200 text-slate-950'
              : 'bg-slate-950/85 border-slate-600 text-slate-200'
          }`}
        >
          RUN
        </button>
        <button
          type="button"
          aria-label="Jump"
          onPointerDown={() => onInput({ jump: true })}
          onPointerUp={() => onInput({ jump: false })}
          onPointerLeave={() => onInput({ jump: false })}
          className="w-14 h-14 rounded-2xl bg-slate-950/85 border-2 border-sky-400 text-sky-200 font-bold text-xs flex flex-col items-center justify-center shadow-lg touch-none"
        >
          <ArrowUp className="w-5 h-5" />
          JUMP
        </button>
        <button
          type="button"
          aria-label="Crouch"
          onPointerDown={() => onInput({ crouch: true })}
          onPointerUp={() => onInput({ crouch: false })}
          onPointerLeave={() => onInput({ crouch: false })}
          className="w-14 h-14 rounded-2xl bg-slate-950/85 border-2 border-slate-600 text-slate-200 font-bold text-xs flex flex-col items-center justify-center shadow-lg touch-none"
        >
          <ChevronDown className="w-5 h-5" />
          DUCK
        </button>
        <button
          type="button"
          aria-label="Interact or Enter Vehicle"
          onClick={onInteract}
          className={`w-14 h-14 rounded-2xl border-2 font-bold text-xs flex flex-col items-center justify-center shadow-lg ${
            hasPrompt
              ? 'bg-emerald-500 border-emerald-200 text-slate-950'
              : 'bg-slate-950/85 border-slate-600 text-slate-300'
          }`}
        >
          <Hand className="w-5 h-5" />
          USE
        </button>
      </div>
    </div>
  );
};
