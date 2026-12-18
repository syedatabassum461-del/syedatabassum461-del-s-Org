import {
  createInitialSaveData,
  MISSION_CATALOG,
  OUTFIT_PRESETS,
  PROPERTY_CATALOG,
  VEHICLE_CATALOG,
} from './data';
import {
  ActiveMissionState,
  FurnitureStyle,
  GameSettings,
  MissionDef,
  OutfitStyle,
  OwnedPropertyState,
  OwnedVehicleRecord,
  PlayerCustomization,
  SaveData,
  TransactionEntry,
  VehicleUpgrades,
} from './types';

export const SAVE_STORAGE_KEY = 'city_life_sim_3d_save_v1';

export function addTransaction(save: SaveData, label: string, amount: number): SaveData {
  const entry: TransactionEntry = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    amount,
    timestamp: Date.now(),
  };
  return {
    ...save,
    money: Math.max(0, save.money + amount),
    transactions: [entry, ...save.transactions].slice(0, 40),
  };
}

export function purchaseVehicle(
  save: SaveData,
  specId: string
): { ok: boolean; reason?: string; save: SaveData } {
  const spec = VEHICLE_CATALOG.find((v) => v.id === specId);
  if (!spec) return { ok: false, reason: 'Vehicle not found', save };
  if (save.ownedVehicles.some((v) => v.specId === specId)) {
    return { ok: true, save: { ...save, activeVehicleSpecId: specId } };
  }
  if (save.money < spec.price) {
    return { ok: false, reason: `Need $${(spec.price - save.money).toLocaleString()} more`, save };
  }
  const newRecord: OwnedVehicleRecord = {
    specId: spec.id,
    color: spec.defaultColor,
    fuel: spec.fuelCapacity,
    upgrades: { engineLevel: 1, handlingLevel: 1, turboLevel: 0 },
  };
  const updated = addTransaction(save, `Purchased ${spec.name}`, -spec.price);
  return {
    ok: true,
    save: {
      ...updated,
      ownedVehicles: [...updated.ownedVehicles, newRecord],
      activeVehicleSpecId: spec.id,
    },
  };
}

export function paintActiveVehicle(save: SaveData, specId: string, color: string): SaveData {
  const idx = save.ownedVehicles.findIndex((v) => v.specId === specId);
  if (idx === -1) return save;
  const cost = 250;
  if (save.money < cost) return save;
  const nextVehicles = save.ownedVehicles.map((v, i) => (i === idx ? { ...v, color } : v));
  return {
    ...addTransaction(save, 'Vehicle Custom Paint', -cost),
    ownedVehicles: nextVehicles,
  };
}

export function upgradeVehicle(
  save: SaveData,
  specId: string,
  stat: keyof VehicleUpgrades
): { ok: boolean; reason?: string; save: SaveData } {
  const idx = save.ownedVehicles.findIndex((v) => v.specId === specId);
  if (idx === -1) return { ok: false, reason: 'Vehicle not owned', save };
  const record = save.ownedVehicles[idx];
  const currentLevel = record.upgrades[stat];
  const maxLevel = stat === 'turboLevel' ? 2 : 3;
  if (currentLevel >= maxLevel) return { ok: false, reason: 'Already maxed', save };
  const cost = (currentLevel + 1) * 1200;
  if (save.money < cost) return { ok: false, reason: `Need $${(cost - save.money).toLocaleString()} more`, save };

  const nextVehicles = save.ownedVehicles.map((v, i) =>
    i === idx
      ? {
          ...v,
          upgrades: { ...v.upgrades, [stat]: currentLevel + 1 },
        }
      : v
  );
  const label = stat === 'engineLevel' ? 'Engine Tune' : stat === 'handlingLevel' ? 'Sport Suspension' : 'Turbo Kit';
  return {
    ok: true,
    save: {
      ...addTransaction(save, `Upgrade: ${label}`, -cost),
      ownedVehicles: nextVehicles,
    },
  };
}

export function refuelVehicle(
  save: SaveData,
  specId: string,
  litersWanted?: number
): { ok: boolean; reason?: string; save: SaveData; addedLiters: number } {
  const spec = VEHICLE_CATALOG.find((v) => v.id === specId);
  const idx = save.ownedVehicles.findIndex((v) => v.specId === specId);
  if (!spec || idx === -1) return { ok: false, reason: 'No active vehicle', save, addedLiters: 0 };
  const currentFuel = save.ownedVehicles[idx].fuel;
  const missing = Math.max(0, spec.fuelCapacity - currentFuel);
  if (missing < 0.5) return { ok: false, reason: 'Tank is already full', save, addedLiters: 0 };

  const liters = Math.min(missing, litersWanted ?? missing);
  const pricePerLiter = 2.5;
  const cost = Math.max(5, Math.round(liters * pricePerLiter));
  if (save.money < cost) return { ok: false, reason: 'Insufficient funds for fuel', save, addedLiters: 0 };

  const nextVehicles = save.ownedVehicles.map((v, i) =>
    i === idx ? { ...v, fuel: Math.min(spec.fuelCapacity, v.fuel + liters) } : v
  );
  return {
    ok: true,
    addedLiters: liters,
    save: {
      ...addTransaction(save, `Refuel ${spec.name}`, -cost),
      ownedVehicles: nextVehicles,
    },
  };
}

export function acquireProperty(
  save: SaveData,
  propertyId: string,
  mode: 'buy' | 'rent'
): { ok: boolean; reason?: string; save: SaveData } {
  const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
  if (!prop) return { ok: false, reason: 'Property not found', save };
  const existing = save.ownedProperties.find((p) => p.propertyId === propertyId);
  if (existing && (existing.ownership === 'owned' || mode === 'rent')) {
    return { ok: false, reason: 'Property already acquired', save };
  }

  const cost = mode === 'buy' ? prop.buyPrice : prop.rentPrice;
  if (save.money < cost) {
    return { ok: false, reason: `Need $${(cost - save.money).toLocaleString()} more`, save };
  }

  const nextProps: OwnedPropertyState[] = existing
    ? save.ownedProperties.map((p) =>
        p.propertyId === propertyId ? { ...p, ownership: 'owned' } : p
      )
    : [
        ...save.ownedProperties,
        {
          propertyId,
          ownership: mode === 'buy' ? 'owned' : 'rented',
          furnitureStyle: 'modern',
          wallColor: prop.interiorAccent,
        },
      ];

  return {
    ok: true,
    save: {
      ...addTransaction(save, `${mode === 'buy' ? 'Bought' : 'Rented'} ${prop.name}`, -cost),
      ownedProperties: nextProps,
    },
  };
}

export function customizePropertyInterior(
  save: SaveData,
  propertyId: string,
  furnitureStyle: FurnitureStyle,
  wallColor: string
): { ok: boolean; save: SaveData } {
  const idx = save.ownedProperties.findIndex((p) => p.propertyId === propertyId);
  if (idx === -1) return { ok: false, save };
  const cost = 350;
  if (save.money < cost) return { ok: false, save };
  const nextProps = save.ownedProperties.map((p, i) =>
    i === idx ? { ...p, furnitureStyle, wallColor } : p
  );
  return {
    ok: true,
    save: {
      ...addTransaction(save, 'Interior Redecoration', -cost),
      ownedProperties: nextProps,
    },
  };
}

export function purchaseOutfit(
  save: SaveData,
  outfit: OutfitStyle,
  customization: PlayerCustomization
): { ok: boolean; reason?: string; save: SaveData } {
  const preset = OUTFIT_PRESETS.find((o) => o.id === outfit);
  const cost = preset ? preset.price : 0;
  if (save.money < cost) return { ok: false, reason: 'Insufficient funds', save };
  const updated = cost > 0 ? addTransaction(save, `Outfit: ${preset?.label ?? outfit}`, -cost) : save;
  return {
    ok: true,
    save: {
      ...updated,
      customization: { ...customization, outfit },
    },
  };
}

export function completeMissionReward(
  save: SaveData,
  mission: MissionDef,
  usedTaxiBonus: boolean
): SaveData {
  const bonus = mission.type === 'taxi' && usedTaxiBonus ? Math.round(mission.reward * 0.25) : 0;
  const total = mission.reward + bonus;
  const completed = save.completedMissionIds.includes(mission.id)
    ? save.completedMissionIds
    : [...save.completedMissionIds, mission.id];
  return {
    ...addTransaction(save, `Job Completed: ${mission.title}`, total),
    completedMissionIds: completed,
  };
}

export function evaluateMissionProgress(
  active: ActiveMissionState,
  playerX: number,
  playerZ: number,
  inVehicle: boolean,
  speedMps: number,
  dt: number
): {
  nextState: ActiveMissionState | null;
  status: 'in_progress' | 'objective_done' | 'completed' | 'failed_timeout';
  def: MissionDef;
} {
  const def = MISSION_CATALOG.find((m) => m.id === active.missionId) ?? MISSION_CATALOG[0];
  let timeRemaining = active.timeRemainingSec;
  if (timeRemaining !== null) {
    timeRemaining -= dt;
    if (timeRemaining <= 0) {
      return { nextState: null, status: 'failed_timeout', def };
    }
  }

  const obj = def.objectives[active.currentObjectiveIndex];
  const dist = Math.hypot(playerX - obj.x, playerZ - obj.z);
  const vehicleOk = !obj.requiresVehicle || inVehicle;
  const stopOk = !obj.requiresStop || Math.abs(speedMps) < 1.8;

  if (dist <= obj.radius && vehicleOk && stopOk) {
    const nextIdx = active.currentObjectiveIndex + 1;
    if (nextIdx >= def.objectives.length) {
      return { nextState: null, status: 'completed', def };
    }
    return {
      nextState: {
        ...active,
        currentObjectiveIndex: nextIdx,
        timeRemainingSec: timeRemaining,
      },
      status: 'objective_done',
      def,
    };
  }

  return {
    nextState: { ...active, timeRemainingSec: timeRemaining },
    status: 'in_progress',
    def,
  };
}

export function serializeSaveData(save: SaveData): string {
  return JSON.stringify({ ...save, savedAt: Date.now() });
}

export function deserializeSaveData(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed.money !== 'number' || !parsed.playerPos) return null;
    const base = createInitialSaveData();
    return {
      ...base,
      ...parsed,
      playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim() ? parsed.playerName.trim().slice(0, 20) : 'Qamber',
      customization: { ...base.customization, ...(parsed.customization ?? {}) },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      ownedVehicles:
        Array.isArray(parsed.ownedVehicles) && parsed.ownedVehicles.length > 0
          ? parsed.ownedVehicles
          : base.ownedVehicles,
      ownedProperties: Array.isArray(parsed.ownedProperties) ? parsed.ownedProperties : [],
      completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : base.transactions,
    };
  } catch {
    return null;
  }
}

export function saveToLocalStorage(save: SaveData): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSaveData(save));
    return true;
  } catch {
    return false;
  }
}

export function loadFromLocalStorage(): SaveData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return deserializeSaveData(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function updateSettings(save: SaveData, partial: Partial<GameSettings>): SaveData {
  return {
    ...save,
    settings: { ...save.settings, ...partial },
  };
}
