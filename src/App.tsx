import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CityEngine } from './game/CityEngine';
import { createInitialSaveData, DISTRICT_LABELS } from './game/data';
import {
  acquireProperty,
  addTransaction,
  customizePropertyInterior,
  loadFromLocalStorage,
  paintActiveVehicle,
  purchaseOutfit,
  purchaseVehicle,
  refuelVehicle,
  SAVE_STORAGE_KEY,
  saveToLocalStorage,
  updateSettings,
  upgradeVehicle,
} from './game/economy';
import {
  ActiveModal,
  FurnitureStyle,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InteractiveSpot,
  PlayerCustomization,
  SaveData,
  VehicleUpgrades,
} from './game/types';
import { GameHud } from './components/GameHud';
import { FullCityMap } from './components/FullCityMap';
import { MobileControls } from './components/MobileControls';
import { Modals } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  money: 4500,
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  district: 'downtown',
  districtLabel: DISTRICT_LABELS.downtown,
  weather: 'sunny',
  worldTimeHours: 10.5,
  inVehicle: false,
  vehicleName: '',
  speedKmh: 0,
  fuel: 0,
  maxFuel: 0,
  crouching: false,
  insidePropertyId: null,
  playerX: 8,
  playerZ: 22,
  playerYaw: Math.PI,
  nearbyPrompt: null,
  activeMission: null,
  waypoint: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CityEngine | null>(null);

  const [existingSave, setExistingSave] = useState<SaveData | null>(() => loadFromLocalStorage());
  const [saveData, setSaveData] = useState<SaveData>(() => existingSave ?? createInitialSaveData());
  const [playerName, setPlayerName] = useState<string>(() => (existingSave?.playerName || 'Qamber'));
  const [phase, setPhase] = useState<GamePhase>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showFullCityMap, setShowFullCityMap] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'success' | 'warn' } | null>(null);
  const [standbyMessage, setStandbyMessage] = useState<string | null>(null);
  const [isTouchOrNarrow, setIsTouchOrNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 || 'ontouchstart' in window : false
  );

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string, tone: 'info' | 'success' | 'warn' = 'info') => {
    setToast({ msg, tone });
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Track narrow/touch viewport changes
  useEffect(() => {
    const check = () => {
      setIsTouchOrNarrow(window.innerWidth < 768 || navigator.maxTouchPoints > 0);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Sync body dataset state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const handleOpenSpotModal = useCallback((spot: InteractiveSpot) => {
    if (spot.kind === 'job_hub') setActiveModal('jobs');
    else if (spot.kind === 'garage') setActiveModal('garage');
    else if (spot.kind === 'petrol') setActiveModal('petrol');
    else if (spot.kind === 'shop_clothes') setActiveModal('character');
    else if (spot.kind === 'shop_food') setActiveModal('shop');
    else if (spot.kind === 'property') setActiveModal('properties');
    else if (spot.kind === 'hospital') {
      setSaveData((prev) => {
        const next = { ...prev, health: 100, stamina: 100 };
        engineRef.current?.syncSaveData(next, false);
        return next;
      });
      showToast('Health & Stamina fully restored at Hospital!', 'success');
    } else if (spot.kind === 'police') {
      showToast('Central Police Precinct: City Law & Safety Active', 'info');
    }
  }, [showToast]);

  // Mount WebGLRenderer & CityEngine ONCE
  useEffect(() => {
    if (!mountRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const startPhase: GamePhase = params.get('autostart') === '1' ? 'playing' : 'title';
    const initial = loadFromLocalStorage() ?? createInitialSaveData();

    const engine = new CityEngine(mountRef.current, initial, startPhase, {
      onHudUpdate: (snap) => setHud(snap),
      onSaveSync: (next) => {
        setSaveData(next);
        setExistingSave(next);
      },
      onToast: showToast,
      onOpenSpotModal: (spot) => {
        engine.setPhase('paused');
        handleOpenSpotModal(spot);
      },
      onPhaseChange: (p) => setPhase(p),
    });

    engineRef.current = engine;
    if (startPhase === 'playing') {
      engine.setPhase('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard shortcuts for Title start (Enter/Space), Pause (Esc/P), Mute (M), Jobs (J)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      if (phase === 'title' && !activeModal && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (existingSave) {
          engineRef.current?.syncSaveData(existingSave, true);
          engineRef.current?.setPhase('playing');
        } else {
          const fresh = { ...createInitialSaveData(), playerName: playerName.trim() || 'Qamber' };
          setSaveData(fresh);
          engineRef.current?.syncSaveData(fresh, true);
          engineRef.current?.setPhase('playing');
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (activeModal) {
          setActiveModal(null);
          if (phase === 'paused') engineRef.current?.setPhase('playing');
        } else if (phase === 'playing') {
          setActiveModal('pause');
          engineRef.current?.setPhase('paused');
        } else if (phase === 'paused') {
          setActiveModal(null);
          engineRef.current?.setPhase('playing');
        }
      } else if (phase === 'playing' && !activeModal) {
        if (e.code === 'KeyM') {
          setSaveData((prev) => {
            const next = updateSettings(prev, { muted: !prev.settings.muted });
            engineRef.current?.syncSaveData(next, false);
            return next;
          });
        } else if (e.code === 'KeyJ') {
          setActiveModal('jobs');
          engineRef.current?.setPhase('paused');
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeModal, existingSave, playerName]);

  const startNewGame = () => {
    const fresh = { ...createInitialSaveData(), playerName: playerName.trim() || 'Qamber' };
    setSaveData(fresh);
    saveToLocalStorage(fresh);
    setExistingSave(fresh);
    setActiveModal(null);
    setStandbyMessage(null);
    engineRef.current?.syncSaveData(fresh, true);
    engineRef.current?.setPhase('playing');
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  const continueGame = () => {
    const loaded = loadFromLocalStorage() ?? saveData;
    setSaveData(loaded);
    setPlayerName(loaded.playerName || 'Qamber');
    setActiveModal(null);
    setStandbyMessage(null);
    engineRef.current?.syncSaveData(loaded, true);
    engineRef.current?.setPhase('playing');
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  const openModalFromHud = (modal: ActiveModal) => {
    setActiveModal(modal);
    if (phase === 'playing') {
      engineRef.current?.setPhase('paused');
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    if (phase === 'paused') {
      engineRef.current?.setPhase('playing');
    }
  };

  const applySaveMutation = (next: SaveData, respawn = false) => {
    setSaveData(next);
    setExistingSave(next);
    saveToLocalStorage(next);
    engineRef.current?.syncSaveData(next, respawn);
  };

  const showMobile =
    phase === 'playing' &&
    !activeModal &&
    (saveData.settings.mobileControlsMode === 'on' ||
      (saveData.settings.mobileControlsMode === 'auto' && isTouchOrNarrow));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {phase === 'title' && !activeModal && (
        <TitleOverlay
          hasSave={!!existingSave}
          playerName={playerName}
          onPlayerNameChange={(name) => {
            const cleanName = name.slice(0, 20);
            setPlayerName(cleanName);
            setSaveData((prev) => ({ ...prev, playerName: cleanName }));
            if (existingSave) {
              const updatedSave = { ...existingSave, playerName: cleanName };
              saveToLocalStorage(updatedSave);
              setExistingSave(updatedSave);
            }
          }}
          onNewGame={startNewGame}
          onContinueGame={continueGame}
          onOpenModal={(m) => setActiveModal(m)}
          onExitStandby={() =>
            setStandbyMessage('Session saved locally. Close browser tab or press Continue anytime.')
          }
          standbyMessage={standbyMessage}
        />
      )}

      {/* Playing HUD */}
      {(phase === 'playing' || (phase === 'paused' && activeModal)) && (
        <GameHud
          playerName={saveData.playerName || 'Qamber'}
          hud={hud}
          muted={saveData.settings.muted}
          onToggleMute={() => {
            const next = updateSettings(saveData, { muted: !saveData.settings.muted });
            applySaveMutation(next);
          }}
          onPause={() => openModalFromHud('pause')}
          onOpenModal={openModalFromHud}
          onInteractPrompt={() => engineRef.current?.triggerInteractOrVehicle()}
          onExitInterior={() => engineRef.current?.exitPropertyInterior()}
          onOpenMap={() => setShowFullCityMap(true)}
        />
      )}

      {showFullCityMap && <FullCityMap hud={hud} onClose={() => setShowFullCityMap(false)} />}

      {/* Mobile Touch Controls */}
      {showMobile && (
        <MobileControls
          inVehicle={hud.inVehicle}
          hasPrompt={!!hud.nearbyPrompt}
          onInput={(partial) => engineRef.current?.setMobileInput(partial)}
          onInteract={() => engineRef.current?.triggerInteractOrVehicle()}
          onHorn={() => engineRef.current?.triggerHorn()}
        />
      )}

      {/* Toast Notifications */}
      {toast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl border font-bold text-xs sm:text-sm shadow-xl pointer-events-none ${
            toast.tone === 'success'
              ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
              : toast.tone === 'warn'
              ? 'bg-rose-950/95 border-rose-400 text-rose-200'
              : 'bg-slate-950/95 border-amber-400 text-amber-200'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Modals (Pause, Jobs, Garage, Character, Properties, Shops, Settings, Economy, Game Over) */}
      <Modals
        modal={activeModal}
        phase={phase}
        saveData={saveData}
        hud={hud}
        onClose={closeModal}
        onResume={closeModal}
        onSwitchModal={(m) => setActiveModal(m)}
        onReturnToTitle={() => {
          engineRef.current?.manualSave();
          setActiveModal(null);
          engineRef.current?.setPhase('title');
        }}
        onManualSave={() => {
          const ok = engineRef.current?.manualSave() ?? saveToLocalStorage(saveData);
          showToast(ok ? 'Game Progress Saved!' : 'Save Failed', ok ? 'success' : 'warn');
        }}
        onResetSave={() => {
          localStorage.removeItem(SAVE_STORAGE_KEY);
          const fresh = createInitialSaveData();
          setSaveData(fresh);
          setExistingSave(null);
          engineRef.current?.syncSaveData(fresh, true);
          showToast('Save data reset to fresh start', 'info');
        }}
        onStartMission={(id) => engineRef.current?.startMission(id)}
        onCancelMission={() => engineRef.current?.cancelMission()}
        onSetWaypoint={(x, z, label) => {
          engineRef.current?.setWaypoint(x, z, label);
          showToast(`GPS Waypoint set: ${label}`, 'info');
        }}
        onBuyOrSelectVehicle={(specId) => {
          const res = purchaseVehicle(saveData, specId);
          if (!res.ok) {
            showToast(res.reason ?? 'Cannot purchase vehicle', 'warn');
            return;
          }
          applySaveMutation(res.save);
          engineRef.current?.sound.playChime(true);
          showToast('Vehicle ready in garage & spawned!', 'success');
        }}
        onPaintVehicle={(specId, color) => {
          const next = paintActiveVehicle(saveData, specId, color);
          if (next === saveData) {
            showToast('Need $250 for custom paint', 'warn');
            return;
          }
          applySaveMutation(next);
          showToast('Custom paint applied!', 'success');
        }}
        onUpgradeVehicle={(specId, stat: keyof VehicleUpgrades) => {
          const res = upgradeVehicle(saveData, specId, stat);
          if (!res.ok) {
            showToast(res.reason ?? 'Cannot upgrade', 'warn');
            return;
          }
          applySaveMutation(res.save);
          engineRef.current?.sound.playChime(true);
          showToast('Performance upgrade installed!', 'success');
        }}
        onRefuelVehicle={(specId) => {
          const res = refuelVehicle(saveData, specId);
          if (!res.ok) {
            showToast(res.reason ?? 'Cannot refuel', 'warn');
            return;
          }
          applySaveMutation(res.save);
          showToast(`Refueled +${Math.round(res.addedLiters)}L`, 'success');
        }}
        onUpdateCustomization={(nextCust: PlayerCustomization) => {
          applySaveMutation({ ...saveData, customization: nextCust });
        }}
        onBuyOutfit={(outfit) => {
          const res = purchaseOutfit(saveData, outfit, saveData.customization);
          if (!res.ok) {
            showToast(res.reason ?? 'Insufficient funds', 'warn');
            return;
          }
          applySaveMutation(res.save);
          showToast('Outfit equipped!', 'success');
        }}
        onAcquireProperty={(propertyId, mode) => {
          const res = acquireProperty(saveData, propertyId, mode);
          if (!res.ok) {
            showToast(res.reason ?? 'Cannot acquire property', 'warn');
            return;
          }
          applySaveMutation(res.save);
          engineRef.current?.sound.playChime(true);
          showToast(`Property ${mode === 'buy' ? 'purchased' : 'rented'}!`, 'success');
        }}
        onEnterInterior={(propertyId) => {
          engineRef.current?.enterPropertyInterior(propertyId);
        }}
        onCustomizeInterior={(propertyId, style: FurnitureStyle, wallColor: string) => {
          const res = customizePropertyInterior(saveData, propertyId, style, wallColor);
          if (!res.ok) {
            showToast('Need $350 to redecorate interior', 'warn');
            return;
          }
          applySaveMutation(res.save);
          showToast('Interior style updated!', 'success');
        }}
        onBuyFood={() => {
          if (saveData.money < 45) {
            showToast('Need $45 for Bistro Meal', 'warn');
            return;
          }
          const next = {
            ...addTransaction(saveData, 'Bistro Meal & Espresso', -45),
            health: Math.min(100, saveData.health + 40),
            stamina: 100,
          };
          applySaveMutation(next, false);
          showToast('Restored +40 HP & Full Stamina!', 'success');
        }}
        onUpdateSettings={(partial: Partial<GameSettings>) => {
          const next = updateSettings(saveData, partial);
          applySaveMutation(next);
        }}
        onHospitalRespawn={() => engineRef.current?.respawnAtHospital()}
      />
    </div>
  );
}
