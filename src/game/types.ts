export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'foggy';

export type TimeOfDayPreset = 'sunrise' | 'morning' | 'afternoon' | 'sunset' | 'night' | 'dynamic';

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export type DistrictId =
  | 'downtown'
  | 'shopping'
  | 'residential'
  | 'civic'
  | 'industrial'
  | 'airport'
  | 'waterfront'
  | 'highway';

export type VehicleCategory = 'car' | 'bike';

export type VehicleBodyStyle =
  | 'sports'
  | 'sedan'
  | 'suv'
  | 'hatchback'
  | 'pickup'
  | 'taxi'
  | 'sportbike'
  | 'streetbike'
  | 'scooter';

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  bodyStyle: VehicleBodyStyle;
  price: number;
  maxSpeed: number; // m/s (1 m/s = 3.6 km/h)
  acceleration: number; // m/s^2
  braking: number; // m/s^2
  handling: number; // rad/s steer responsiveness
  fuelCapacity: number; // liters
  fuelBurnRate: number; // liters/sec at full throttle
  mass: number;
  width: number;
  length: number;
  height: number;
  defaultColor: string;
  description: string;
}

export interface VehicleUpgrades {
  engineLevel: number; // 1..3
  handlingLevel: number; // 1..3
  turboLevel: number; // 0..2
}

export interface OwnedVehicleRecord {
  specId: string;
  color: string;
  fuel: number;
  upgrades: VehicleUpgrades;
}

export type CharacterGender = 'female' | 'male';

export type OutfitStyle = 'casual' | 'streetwear' | 'business' | 'sport' | 'jacket';
export type HairStyle = 'short' | 'slick' | 'bob' | 'mohawk' | 'cap';

export interface PlayerCustomization {
  gender: CharacterGender;
  outfit: OutfitStyle;
  hair: HairStyle;
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  accentColor: string;
}

export type JobType =
  | 'taxi'
  | 'food_delivery'
  | 'package_delivery'
  | 'vehicle_delivery'
  | 'parking_challenge'
  | 'city_exploration'
  | 'driving_challenge';

export interface MissionObjective {
  label: string;
  x: number;
  z: number;
  radius: number;
  requiresVehicle?: boolean;
  requiresStop?: boolean;
}

export interface MissionDef {
  id: string;
  type: JobType;
  title: string;
  description: string;
  reward: number;
  timeLimitSec: number | null;
  suggestedVehicleId?: string;
  objectives: MissionObjective[];
}

export interface ActiveMissionState {
  missionId: string;
  currentObjectiveIndex: number;
  timeRemainingSec: number | null;
  startedAt: number;
}

export type FurnitureStyle = 'minimal' | 'modern' | 'luxury';

export interface PropertyDef {
  id: string;
  name: string;
  district: DistrictId;
  kind: 'apartment' | 'house' | 'penthouse' | 'mansion' | 'loft';
  buyPrice: number;
  rentPrice: number;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  hasGarage: boolean;
  description: string;
  interiorAccent: string;
}

export interface OwnedPropertyState {
  propertyId: string;
  ownership: 'owned' | 'rented';
  furnitureStyle: FurnitureStyle;
  wallColor: string;
}

export interface TransactionEntry {
  id: string;
  label: string;
  amount: number; // positive = earned, negative = spent
  timestamp: number;
}

export interface GameSettings {
  quality: QualityPreset;
  weather: WeatherType;
  dynamicWeather: boolean;
  timePreset: TimeOfDayPreset;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  mobileControlsMode: 'auto' | 'on' | 'off';
  cameraSensitivity: number;
}

export interface SaveData {
  playerName: string;
  version: number;
  savedAt: number;
  playerPos: { x: number; y: number; z: number; yaw: number };
  money: number;
  health: number;
  stamina: number;
  customization: PlayerCustomization;
  ownedVehicles: OwnedVehicleRecord[];
  activeVehicleSpecId: string;
  ownedProperties: OwnedPropertyState[];
  completedMissionIds: string[];
  transactions: TransactionEntry[];
  settings: GameSettings;
  worldTimeHours: number; // 0..24
}

export interface InteractiveSpot {
  id: string;
  kind: 'petrol' | 'garage' | 'shop_clothes' | 'shop_food' | 'job_hub' | 'property' | 'hospital' | 'police';
  label: string;
  x: number;
  z: number;
  radius: number;
  propertyId?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  money: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  district: DistrictId;
  districtLabel: string;
  weather: WeatherType;
  worldTimeHours: number;
  inVehicle: boolean;
  vehicleName: string;
  speedKmh: number;
  fuel: number;
  maxFuel: number;
  crouching: boolean;
  insidePropertyId: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  nearbyPrompt: {
    action: 'enter_vehicle' | 'exit_vehicle' | 'interact_spot';
    label: string;
    key: string;
    spot?: InteractiveSpot;
    vehicleSpecId?: string;
  } | null;
  activeMission: {
    def: MissionDef;
    objectiveIndex: number;
    objective: MissionObjective;
    timeRemainingSec: number | null;
    distanceMeters: number;
  } | null;
  waypoint: { x: number; z: number; label: string } | null;
}

export type ActiveModal =
  | null
  | 'pause'
  | 'jobs'
  | 'garage'
  | 'character'
  | 'properties'
  | 'shop'
  | 'petrol'
  | 'settings'
  | 'economy'
  | 'interior';
