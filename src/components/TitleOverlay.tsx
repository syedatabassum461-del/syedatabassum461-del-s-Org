import React from 'react';
import { Play, RotateCcw, Car, User, Settings, LogOut, MapPinned } from 'lucide-react';
import { ActiveModal } from '../game/types';

interface TitleOverlayProps {
  hasSave: boolean;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onExitStandby: () => void;
  standbyMessage: string | null;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSave, playerName, onPlayerNameChange, onNewGame, onContinueGame, onOpenModal, onExitStandby, standbyMessage,
}) => (
  <div className="title-screen cinematic-lobby-v2 fixed inset-0 z-20 flex items-center overflow-hidden">
    <div className="lobby-v2-shade" aria-hidden="true" />
    <div className="lobby-v2-collage" aria-hidden="true">
      <div className="lobby-v2-panel lobby-v2-villa" />
      <div className="lobby-v2-panel lobby-v2-street" />
      <div className="lobby-v2-panel lobby-v2-beach" />
    </div>

    <div className="lobby-v2-content relative z-10 flex h-full w-full flex-col justify-between p-5 sm:p-8 lg:p-10">
      <header className="flex items-center justify-between gap-4">
        <div className="lobby-v2-kicker"><span /> OPEN WORLD EXPERIENCE</div>
        <div className="lobby-v2-edition">CITY LIFE <b>3D</b></div>
      </header>

      <main className="lobby-v2-main flex flex-1 flex-col justify-center">
        <div className="lobby-v2-brand">
          <div className="lobby-v2-brand-overline">WELCOME TO YOUR WORLD</div>
          <h1><span>CITY LIFE</span><strong>SIMULATOR <i>3D</i></strong></h1>
          <p>EXPLORE THE CITY. LIVE YOUR STORY.</p>
        </div>

        <nav className="lobby-v2-menu" aria-label="Main menu">
          <label className="mb-3 block max-w-sm text-xs font-bold uppercase tracking-widest text-slate-300">
            Player username
            <input
              type="text"
              value={playerName}
              maxLength={20}
              onChange={(event) => onPlayerNameChange(event.target.value)}
              placeholder="Enter your username"
              aria-label="Player username"
              className="mt-2 w-full rounded-xl border border-white/20 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case tracking-normal text-white outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30"
            />
          </label>
          {hasSave && (
            <button type="button" className="lobby-v2-button lobby-v2-primary" onClick={onContinueGame}>
              <Play className="h-5 w-5 fill-current" /> <span>Continue Game</span><b>01</b>
            </button>
          )}
          <button type="button" className={`lobby-v2-button ${hasSave ? '' : 'lobby-v2-primary'}`} onClick={onNewGame}>
            {hasSave ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
            <span>New Game</span><b>02</b>
          </button>
          <div className="lobby-v2-menu-grid">
            <button type="button" className="lobby-v2-button" onClick={() => onOpenModal('garage')}><Car /><span>Garage</span></button>
            <button type="button" className="lobby-v2-button" onClick={() => onOpenModal('character')}><User /><span>Character</span></button>
            <button type="button" className="lobby-v2-button" onClick={() => onOpenModal('settings')}><Settings /><span>Settings</span></button>
            <button type="button" className="lobby-v2-button" onClick={onExitStandby}><LogOut /><span>Exit</span></button>
          </div>
          {standbyMessage && <p className="lobby-v2-status">{standbyMessage}</p>}
        </nav>
      </main>

      <footer className="lobby-v2-footer flex items-end justify-between gap-4">
        <div><span className="lobby-v2-footer-label"><MapPinned /> OPEN WORLD METROPOLIS</span><p>EXPLORE <i>·</i> DRIVE <i>·</i> BUILD YOUR DREAM LIFE</p></div>
        <div className="lobby-v2-controls">WASD MOVE <i>·</i> SHIFT RUN <i>·</i> SPACE JUMP <i>·</i> E INTERACT</div>
      </footer>
    </div>
  </div>
);
