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
    <div className="title-screen fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10">
      {/* Minimal cinematic game identity */}
      <div className="max-w-md pointer-events-auto">
        <div className="title-brand mb-6">
          <div className="title-brand-kicker">OPEN WORLD EXPERIENCE</div>
          <div className="title-brand-name">CITY LIFE</div>
          <div className="title-brand-subtitle">SIMULATOR <span>3D</span></div>
          <div className="title-brand-rule" />
        </div>

        {/* Main Menu Stack */}
        <div className="title-menu-panel border rounded-2xl p-4 space-y-2.5 w-full max-w-[300px]">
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
        <p className="title-control-hint inline-block px-3 py-1 rounded-lg text-xs sm:text-sm font-medium tracking-wide text-slate-100">
          WASD Move · Shift Run · Space Jump · E Vehicle · F Interact · Drag Look · Esc Pause
        </p>
      </div>
    </div>
  );
};
