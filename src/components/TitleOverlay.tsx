import React from 'react';
import { Play, RotateCcw, Car, User, Settings, LogOut, MapPinned } from 'lucide-react';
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
    <div className="title-screen cinematic-lobby fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-between px-4 py-5 sm:px-8 sm:py-7">
      <div className="lobby-topbar pointer-events-auto flex w-full items-center justify-between">
        <div className="lobby-overline"><span className="lobby-live-dot" /> OPEN WORLD · CITY EDITION</div>
        <div className="lobby-version">CITY LIFE SIMULATOR <span>3D</span></div>
      </div>

      <main className="lobby-center pointer-events-none flex w-full flex-1 flex-col items-center justify-center text-center">
        <div className="lobby-scene-label">YOUR CITY. YOUR STORY.</div>
        <div className="lobby-title-lockup" aria-label="City Life Simulator 3D">
          <div className="lobby-title-small">CITY</div>
          <div className="lobby-title-main">LIFE</div>
          <div className="lobby-title-bottom">SIMULATOR <span>3D</span></div>
        </div>
        <p className="lobby-tagline">LIVE THE CITY · BUILD YOUR STORY</p>
      </main>

      <div className="lobby-bottom pointer-events-auto flex w-full flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="title-menu-panel lobby-menu border rounded-2xl p-3 sm:p-4 space-y-2 w-full max-w-sm">
          {hasSave && (
            <button type="button" data-start="true" onClick={onContinueGame}
              className="lobby-primary w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-base cursor-pointer">
              <Play className="w-5 h-5 fill-current" /> Continue Game
            </button>
          )}
          <button type="button" data-start={!hasSave ? 'true' : undefined} onClick={onNewGame}
            className={`w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-base cursor-pointer ${hasSave ? 'lobby-secondary' : 'lobby-primary'}`}>
            {hasSave ? <RotateCcw className="w-4 h-4" /> : <Play className="w-5 h-5 fill-current" />}
            New Game
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onOpenModal('garage')} className="lobby-secondary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
              <Car className="w-4 h-4 text-sky-300" /> Garage
            </button>
            <button type="button" onClick={() => onOpenModal('character')} className="lobby-secondary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
              <User className="w-4 h-4 text-emerald-300" /> Character
            </button>
            <button type="button" onClick={() => onOpenModal('settings')} className="lobby-secondary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
              <Settings className="w-4 h-4" /> Settings
            </button>
            <button type="button" onClick={onExitStandby} className="lobby-secondary flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
              <LogOut className="w-4 h-4 text-rose-300" /> Exit
            </button>
          </div>
          {standbyMessage && <p className="text-xs text-amber-200 text-center pt-1">{standbyMessage}</p>}
        </div>

        <div className="lobby-footer-info hidden sm:block text-right">
          <div className="lobby-location"><MapPinned className="w-4 h-4" /> OPEN WORLD METROPOLIS</div>
          <p>WASD MOVE <span>·</span> SHIFT RUN <span>·</span> SPACE JUMP <span>·</span> E INTERACT</p>
        </div>
        <div className="title-control-hint sm:hidden self-center px-3 py-2 rounded-lg text-[10px] font-semibold tracking-wide">
          WASD Move · Shift Run · Space Jump · E Interact
        </div>
      </div>
    </div>
  );
};
