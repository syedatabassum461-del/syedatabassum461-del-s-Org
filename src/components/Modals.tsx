import React from 'react';
import {
  Briefcase,
  Building2,
  Car,
  Check,
  Coins,
  Fuel,
  Home,
  MapPin,
  Paintbrush,
  Play,
  RotateCcw,
  Save,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  HAIRSTYLE_PRESETS,
  MISSION_CATALOG,
  OUTFIT_PRESETS,
  PAINT_SWATCHES,
  PROPERTY_CATALOG,
  VEHICLE_CATALOG,
} from '../game/data';
import {
  ActiveModal,
  FurnitureStyle,
  GamePhase,
  GameSettings,
  HudSnapshot,
  PlayerCustomization,
  QualityPreset,
  SaveData,
  TimeOfDayPreset,
  VehicleUpgrades,
  WeatherType,
} from '../game/types';

interface ModalsProps {
  modal: ActiveModal;
  phase: GamePhase;
  saveData: SaveData;
  hud: HudSnapshot;
  onClose: () => void;
  onResume: () => void;
  onSwitchModal: (m: ActiveModal) => void;
  onReturnToTitle: () => void;
  onManualSave: () => void;
  onResetSave: () => void;
  onStartMission: (id: string) => void;
  onCancelMission: () => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onBuyOrSelectVehicle: (specId: string) => void;
  onPaintVehicle: (specId: string, color: string) => void;
  onUpgradeVehicle: (specId: string, stat: keyof VehicleUpgrades) => void;
  onRefuelVehicle: (specId: string) => void;
  onUpdateCustomization: (next: PlayerCustomization) => void;
  onBuyOutfit: (outfit: PlayerCustomization['outfit']) => void;
  onAcquireProperty: (propertyId: string, mode: 'buy' | 'rent') => void;
  onEnterInterior: (propertyId: string) => void;
  onCustomizeInterior: (propertyId: string, style: FurnitureStyle, wallColor: string) => void;
  onBuyFood: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onHospitalRespawn: () => void;
}

const ModalFrame: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, icon, onClose, children }) => (
  <div
    className="fixed inset-0 z-30 bg-slate-950/75 flex items-center justify-center p-3 sm:p-6"
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/70">
        <div className="flex items-center gap-2.5 text-slate-100 font-bold text-lg">
          {icon}
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto space-y-4 text-slate-200">{children}</div>
    </div>
  </div>
);

export const Modals: React.FC<ModalsProps> = ({
  modal,
  phase,
  saveData,
  hud,
  onClose,
  onResume,
  onSwitchModal,
  onReturnToTitle,
  onManualSave,
  onResetSave,
  onStartMission,
  onCancelMission,
  onSetWaypoint,
  onBuyOrSelectVehicle,
  onPaintVehicle,
  onUpgradeVehicle,
  onRefuelVehicle,
  onUpdateCustomization,
  onBuyOutfit,
  onAcquireProperty,
  onEnterInterior,
  onCustomizeInterior,
  onBuyFood,
  onUpdateSettings,
  onHospitalRespawn,
}) => {
  if (phase === 'gameover') {
    return (
      <div
        className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Medical Emergency"
      >
        <div className="bg-slate-900 border border-rose-500/60 rounded-2xl p-6 max-w-md w-full shadow-2xl text-center space-y-4">
          <h2 className="text-2xl font-black text-rose-400">Knocked Out</h2>
          <p className="text-sm text-slate-300">
            Paramedics have transported you to Metro General Hospital.
          </p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400 uppercase">Cash</div>
              <div className="text-base font-bold text-emerald-400 tabular-nums">
                ${saveData.money.toLocaleString()}
              </div>
            </div>
            <div className="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400 uppercase">Jobs</div>
              <div className="text-base font-bold text-amber-400 tabular-nums">
                {saveData.completedMissionIds.length}
              </div>
            </div>
            <div className="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800">
              <div className="text-[11px] text-slate-400 uppercase">Fleet</div>
              <div className="text-base font-bold text-sky-400 tabular-nums">
                {saveData.ownedVehicles.length}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-start="true"
            onClick={onHospitalRespawn}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
          >
            Recover at Hospital
          </button>
        </div>
      </div>
    );
  }

  if (!modal) return null;

  if (modal === 'pause') {
    return (
      <ModalFrame title="Game Paused" icon={<Play className="w-5 h-5 text-amber-400" />} onClose={onResume}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onResume}
            className="sm:col-span-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base cursor-pointer"
          >
            Resume Playing
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('jobs')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <Briefcase className="w-5 h-5 text-amber-400" /> Jobs & Missions
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('garage')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <Car className="w-5 h-5 text-sky-400" /> Garage & Vehicles
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('properties')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <Building2 className="w-5 h-5 text-emerald-400" /> Houses & Apartments
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('character')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <User className="w-5 h-5 text-violet-400" /> Character Appearance
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('economy')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <Coins className="w-5 h-5 text-emerald-400" /> Economy & Ledger
          </button>
          <button
            type="button"
            onClick={() => onSwitchModal('settings')}
            className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center gap-2.5 font-semibold cursor-pointer"
          >
            <Settings className="w-5 h-5 text-slate-300" /> Settings & Graphics
          </button>
          <button
            type="button"
            onClick={onManualSave}
            className="p-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white flex items-center justify-center gap-2 font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Progress
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="p-3 rounded-xl bg-rose-900/70 hover:bg-rose-800 text-rose-100 flex items-center justify-center gap-2 font-bold cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'jobs') {
    return (
      <ModalFrame title="Jobs & City Missions" icon={<Briefcase className="w-5 h-5 text-amber-400" />} onClose={onClose}>
        {hud.activeMission && (
          <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs uppercase font-bold text-amber-300">Active Mission</div>
              <div className="font-bold text-slate-100">{hud.activeMission.def.title}</div>
              <div className="text-xs text-slate-300">{hud.activeMission.objective.label}</div>
            </div>
            <button
              type="button"
              onClick={onCancelMission}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
            >
              Abandon
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MISSION_CATALOG.map((m) => {
            const done = saveData.completedMissionIds.includes(m.id);
            const active = hud.activeMission?.def.id === m.id;
            return (
              <div key={m.id} className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase font-bold text-sky-400">
                      {m.type.replace('_', ' ')}
                    </span>
                    <span className="text-sm font-extrabold text-emerald-400 tabular-nums">
                      +${m.reward.toLocaleString()}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-100 mt-1">{m.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{m.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400">
                    {m.timeLimitSec ? `Timer: ${m.timeLimitSec}s` : 'Untimed'}
                    {done ? ' · Completed' : ''}
                  </span>
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => {
                      onStartMission(m.id);
                      onClose();
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {active ? 'Active' : done ? 'Replay' : 'Accept Job'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'garage') {
    const activeOwned = saveData.ownedVehicles.find((v) => v.specId === saveData.activeVehicleSpecId);
    const activeSpec = VEHICLE_CATALOG.find((v) => v.id === saveData.activeVehicleSpecId);
    return (
      <ModalFrame title="Metro Auto Garage & Dealership" icon={<Car className="w-5 h-5 text-sky-400" />} onClose={onClose}>
        {activeOwned && activeSpec && (
          <div className="bg-slate-950/80 border border-sky-500/40 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs uppercase font-bold text-sky-400">Active Vehicle</div>
                <div className="text-lg font-extrabold text-slate-100">{activeSpec.name}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRefuelVehicle(activeSpec.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Fuel className="w-3.5 h-3.5" />
                  Refuel ({Math.round(activeOwned.fuel)}/{activeSpec.fuelCapacity}L)
                </button>
              </div>
            </div>

            {/* Paint Swatches */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 flex items-center gap-1 mr-1">
                <Paintbrush className="w-3.5 h-3.5" /> Paint ($250):
              </span>
              {PAINT_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Paint ${swatch}`}
                  onClick={() => onPaintVehicle(activeSpec.id, swatch)}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                    activeOwned.color.toLowerCase() === swatch.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>

            {/* Performance Upgrades */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                [
                  ['engineLevel', 'Engine', 3],
                  ['handlingLevel', 'Handling', 3],
                  ['turboLevel', 'Turbo', 2],
                ] as const
              ).map(([key, label, maxLv]) => {
                const lv = activeOwned.upgrades[key];
                const maxed = lv >= maxLv;
                const cost = (lv + 1) * 1200;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={maxed}
                    onClick={() => onUpgradeVehicle(activeSpec.id, key)}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      maxed
                        ? 'bg-slate-900 border-slate-800 text-slate-500'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1">
                        <Wrench className="w-3.5 h-3.5 text-amber-400" /> {label}
                      </span>
                      <span>Lv.{lv}/{maxLv}</span>
                    </div>
                    <div className="text-[11px] text-emerald-400 mt-1">
                      {maxed ? 'Maxed' : `Upgrade $${cost.toLocaleString()}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Full Catalog */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {VEHICLE_CATALOG.map((v) => {
            const owned = saveData.ownedVehicles.some((ov) => ov.specId === v.id);
            const active = saveData.activeVehicleSpecId === v.id;
            return (
              <div
                key={v.id}
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-sky-950/40 border-sky-400'
                    : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase font-bold text-slate-400">
                      {v.category === 'bike' ? 'Motorcycle / Scooter' : 'Automobile'}
                    </span>
                    <span className="text-xs font-bold text-amber-400 tabular-nums">
                      {Math.round(v.maxSpeed * 3.6)} km/h
                    </span>
                  </div>
                  <div className="font-bold text-slate-100 mt-0.5">{v.name}</div>
                  <p className="text-xs text-slate-400 mt-1">{v.description}</p>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-extrabold text-emerald-400 tabular-nums">
                    {owned ? 'Owned' : `$${v.price.toLocaleString()}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBuyOrSelectVehicle(v.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-slate-950'
                        : owned
                        ? 'bg-slate-700 hover:bg-slate-600 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {active ? 'Selected' : owned ? 'Spawn & Select' : 'Buy Vehicle'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'character') {
    const c = saveData.customization;
    return (
      <ModalFrame title="Character Customization" icon={<User className="w-5 h-5 text-emerald-400" />} onClose={onClose}>
        <div className="space-y-4">
          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 mb-2">Character Type</h3>
            <div className="grid grid-cols-2 gap-2">
              {(['female', 'male'] as const).map((gender) => (
                <button
                  key={gender}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...c, gender })}
                  className={`py-3 rounded-xl border text-sm font-bold capitalize cursor-pointer ${
                    (c.gender ?? 'female') === gender
                      ? 'bg-violet-600/30 border-violet-400 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {gender === 'female' ? 'Female Character' : 'Male Character'}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Choose your player model profile. Your choice is saved with game progress.</p>
          </div>

          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 mb-2">Outfits</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {OUTFIT_PRESETS.map((o) => {
                const selected = c.outfit === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onBuyOutfit(o.id)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                      selected
                        ? 'bg-emerald-600/30 border-emerald-400 text-white'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div>{o.label}</div>
                    <div className="text-[11px] text-amber-300 mt-0.5">
                      {selected ? 'Equipped' : o.price === 0 ? 'Free' : `$${o.price}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs uppercase font-bold text-slate-400 mb-2">Hairstyle</h3>
            <div className="flex flex-wrap gap-2">
              {HAIRSTYLE_PRESETS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...c, hair: h.id })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    c.hair === h.id
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(
              [
                ['skinColor', 'Skin'],
                ['shirtColor', 'Top'],
                ['pantsColor', 'Bottoms'],
                ['hairColor', 'Hair'],
                ['accentColor', 'Accent'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 flex flex-col gap-1.5 text-xs font-semibold cursor-pointer">
                <span className="text-slate-400">{label}</span>
                <input
                  type="color"
                  value={c[field]}
                  onChange={(e) => onUpdateCustomization({ ...c, [field]: e.target.value })}
                  className="w-full h-8 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
            ))}
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'properties' || modal === 'interior') {
    return (
      <ModalFrame title="Real Estate & Owned Properties" icon={<Home className="w-5 h-5 text-emerald-400" />} onClose={onClose}>
        <div className="space-y-3">
          {PROPERTY_CATALOG.map((p) => {
            const owned = saveData.ownedProperties.find((op) => op.propertyId === p.id);
            return (
              <div key={p.id} className="bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-bold text-emerald-400">{p.kind}</span>
                      {owned && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                          {owned.ownership === 'owned' ? 'Owned' : 'Rented'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-slate-100 mt-0.5">{p.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{p.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSetWaypoint(p.doorX, p.doorZ, p.name);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-amber-400" /> Waypoint
                    </button>

                    {!owned && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAcquireProperty(p.id, 'rent')}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Rent ${p.rentPrice.toLocaleString()}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcquireProperty(p.id, 'buy')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Buy ${p.buyPrice.toLocaleString()}
                        </button>
                      </>
                    )}

                    {owned && (
                      <>
                        {owned.ownership === 'rented' && (
                          <button
                            type="button"
                            onClick={() => onAcquireProperty(p.id, 'buy')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Buy Out ${p.buyPrice.toLocaleString()}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onEnterInterior(p.id);
                            onClose();
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Enter Interior
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {owned && (
                  <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">Furniture Style ($350):</span>
                    {(['minimal', 'modern', 'luxury'] as FurnitureStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onCustomizeInterior(p.id, st, owned.wallColor)}
                        className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                          owned.furnitureStyle === st
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                    <span className="text-slate-400 font-semibold ml-2">Walls:</span>
                    {['#38bdf8', '#f59e0b', '#10b981', '#a855f7', '#e2e8f0'].map((wc) => (
                      <button
                        key={wc}
                        type="button"
                        aria-label={`Wall color ${wc}`}
                        onClick={() => onCustomizeInterior(p.id, owned.furnitureStyle, wc)}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          owned.wallColor === wc ? 'border-white scale-110' : 'border-slate-600'
                        }`}
                        style={{ backgroundColor: wc }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'shop' || modal === 'petrol') {
    const activeSpec = VEHICLE_CATALOG.find((v) => v.id === saveData.activeVehicleSpecId);
    const activeOwned = saveData.ownedVehicles.find((v) => v.specId === saveData.activeVehicleSpecId);
    return (
      <ModalFrame
        title={modal === 'petrol' ? 'Fuel & Service Station' : 'City Shops & Dining'}
        icon={modal === 'petrol' ? <Fuel className="w-5 h-5 text-emerald-400" /> : <ShoppingBag className="w-5 h-5 text-amber-400" />}
        onClose={onClose}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeSpec && activeOwned && (
            <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-bold text-slate-100">Refuel {activeSpec.name}</div>
              <div className="text-xs text-slate-400">
                Current tank: {Math.round(activeOwned.fuel)} / {activeSpec.fuelCapacity}L ($2.50/L)
              </div>
              <button
                type="button"
                onClick={() => onRefuelVehicle(activeSpec.id)}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Fill Tank
              </button>
            </div>
          )}

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-bold text-slate-100">Bistro Meal & Espresso</div>
            <div className="text-xs text-slate-400">Restores +40 HP and refills Stamina ($45)</div>
            <button
              type="button"
              onClick={onBuyFood}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Buy Meal ($45)
            </button>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-2 sm:col-span-2">
            <div className="font-bold text-slate-100">Vogue Urban Apparel</div>
            <div className="text-xs text-slate-400">Browse outfits, hairstyles, and fresh colors.</div>
            <button
              type="button"
              onClick={() => onSwitchModal('character')}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
            >
              Open Wardrobe
            </button>
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (modal === 'economy') {
    return (
      <ModalFrame title="City Bank & Transaction History" icon={<Coins className="w-5 h-5 text-emerald-400" />} onClose={onClose}>
        <div className="bg-slate-950/80 border border-emerald-500/40 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs uppercase font-bold text-slate-400">Available Balance</div>
            <div className="text-2xl font-black text-emerald-400 tabular-nums">
              ${saveData.money.toLocaleString()}
            </div>
          </div>
          <div className="text-right text-xs text-slate-400">
            <div>Vehicles: {saveData.ownedVehicles.length}</div>
            <div>Properties: {saveData.ownedProperties.length}</div>
          </div>
        </div>

        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {saveData.transactions.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
            >
              <span className="text-slate-200 font-medium">{tx.label}</span>
              <span
                className={`font-bold tabular-nums ${
                  tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {tx.amount >= 0 ? `+$${tx.amount.toLocaleString()}` : `-$${Math.abs(tx.amount).toLocaleString()}`}
              </span>
            </div>
          ))}
        </div>
      </ModalFrame>
    );
  }

  // Settings Modal
  const s = saveData.settings;
  return (
    <ModalFrame title="Settings, Environment & Save" icon={<Settings className="w-5 h-5 text-slate-300" />} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="text-xs uppercase font-bold text-slate-400">Graphics Quality</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['low', 'medium', 'high', 'ultra'] as QualityPreset[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onUpdateSettings({ quality: q })}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  s.quality === q ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-slate-400">Weather</span>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={s.dynamicWeather}
                onChange={(e) => onUpdateSettings({ dynamicWeather: e.target.checked })}
              />
              Dynamic
            </label>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['sunny', 'cloudy', 'rainy', 'foggy'] as WeatherType[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onUpdateSettings({ weather: w, dynamicWeather: false })}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  s.weather === w ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="text-xs uppercase font-bold text-slate-400">Time of Day</div>
          <select
            aria-label="Time of Day"
            value={s.timePreset}
            onChange={(e) => onUpdateSettings({ timePreset: e.target.value as TimeOfDayPreset })}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-100"
          >
            <option value="dynamic">Dynamic Cycle</option>
            <option value="sunrise">Sunrise (06:15)</option>
            <option value="morning">Morning (10:00)</option>
            <option value="afternoon">Afternoon (15:00)</option>
            <option value="sunset">Sunset (18:25)</option>
            <option value="night">Night (22:30)</option>
          </select>
        </div>

        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="text-xs uppercase font-bold text-slate-400">Touch / Mobile Controls</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['auto', 'on', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ mobileControlsMode: mode })}
                className={`py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                  s.mobileControlsMode === mode
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-xs space-y-1">
            <span className="text-slate-400 font-bold">Master Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.masterVolume}
              onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="text-slate-400 font-bold">SFX Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.sfxVolume}
              onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="text-slate-400 font-bold">Music Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={s.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={onManualSave}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-4 h-4" /> Save Progress Now
        </button>
        <button
          type="button"
          onClick={onResetSave}
          className="px-4 py-2 rounded-xl bg-rose-900/70 hover:bg-rose-800 text-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Reset Save Data
        </button>
      </div>
    </ModalFrame>
  );
};
