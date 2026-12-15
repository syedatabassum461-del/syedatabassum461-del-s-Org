import React from 'react';
import { Play, RotateCcw, Car, User, Settings, LogOut } from 'lucide-react';
import { ActiveModal } from '../game/types';

interface TitleOverlayProps {
  hasSave: boolean;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onExitStandby: () => void;
  standbyMessage: string | null;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSave,
  onNewGame,
  onContinueGame,
  onOpenModal,
  onExitStandby,
  standbyMessage,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10">
      {/* Upper-Left Negative Space Title Lockup */}
      <div className="max-w-md pointer-events-auto">
        <div className="mb-5">
          <svg
            viewBox="0 0 420 112"
            className="w-full max-w-[390px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
            aria-label="City Life Simulator 3D"
          >
            {/* Geometric skyline crest emblem */}
            <g fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5">
              <rect x="6" y="42" width="14" height="52" rx="2" fill="#38bdf8" />
              <rect x="24" y="18" width="18" height="76" rx="2" fill="#f8fafc" />
              <polygon points="33,4 28,18 38,18" fill="#f59e0b" />
              <rect x="46" y="34" width="14" height="60" rx="2" fill="#94a3b8" />
              <path d="M2 94 H64" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Primary Display Typography */}
            <text
              x="76"
              y="48"
              fill="#f8fafc"
              stroke="#020617"
              strokeWidth="5"
              paintOrder="stroke fill"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="900"
              fontSize="36"
              letterSpacing="1.5"
            >
              CITY LIFE
            </text>
            <text
              x="77"
              y="82"
              fill="#fbbf24"
              stroke="#020617"
              strokeWidth="4.5"
              paintOrder="stroke fill"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize="24"
              letterSpacing="4.2"
            >
              SIMULATOR 3D
            </text>
          </svg>
        </div>

        {/* Main Menu Stack */}
        <div className="bg-slate-950/85 border border-slate-700/70 rounded-2xl p-4 shadow-2xl space-y-2.5 w-full max-w-[300px]">
          {hasSave && (
            <button
              type="button"
              data-start="true"
              onClick={onContinueGame}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-base transition cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              Continue Game
            </button>
          )}

          <button
            type="button"
            data-start={!hasSave ? 'true' : undefined}
            onClick={onNewGame}
            className={`w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-base transition cursor-pointer ${
              hasSave
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            {hasSave ? <RotateCcw className="w-4 h-4" /> : <Play className="w-5 h-5 fill-current" />}
            New Game
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenModal('garage')}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-sm font-semibold transition cursor-pointer"
            >
              <Car className="w-4 h-4 text-sky-400" />
              Garage
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('character')}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-sm font-semibold transition cursor-pointer"
            >
              <User className="w-4 h-4 text-emerald-400" />
              Character
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-sm font-semibold transition cursor-pointer"
            >
              <Settings className="w-4 h-4 text-slate-300" />
              Settings
            </button>
            <button
              type="button"
              onClick={onExitStandby}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 text-sm font-semibold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              Exit
            </button>
          </div>

          {standbyMessage && (
            <p className="text-xs text-amber-300 text-center pt-1">{standbyMessage}</p>
          )}
        </div>
      </div>

      {/* Flat Borderless Control Hint Line at Bottom Safe Margin */}
      <div className="w-full text-center pb-1">
        <p className="inline-block px-3 py-1 rounded-lg bg-slate-950/65 text-xs sm:text-sm font-medium tracking-wide text-slate-100 shadow-lg">
          WASD Move · Shift Run · Space Jump · E Vehicle · F Interact · Drag Look · Esc Pause
        </p>
      </div>
    </div>
  );
};
