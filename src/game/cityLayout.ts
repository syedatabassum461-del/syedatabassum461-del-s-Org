import { PROPERTY_CATALOG } from './data';
import { DistrictId, InteractiveSpot } from './types';

export const ROAD_COORDS = [-180, -120, -60, 0, 60, 120, 180] as const;
export const ROAD_HALF_WIDTH = 7; // 14m wide two-lane road
export const SIDEWALK_WIDTH = 4; // 4m wide sidewalks on each side
export const BLOCK_MARGIN = ROAD_HALF_WIDTH + SIDEWALK_WIDTH; // 11m from road centerline
export const WORLD_MIN = -235;
export const WORLD_MAX = 235;
export const BEACH_START_Z = 192;
export const WATER_START_Z = 212;

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'prop' | 'boundary';
}

export interface BuildingFootprint {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  district: DistrictId;
  style:
    | 'skyscraper'
    | 'mall'
    | 'hospital'
    | 'police'
    | 'restaurant'
    | 'petrol'
    | 'airport'
    | 'railway'
    | 'industrial'
    | 'apartment'
    | 'house'
    | 'garage'
    | 'shop';
  color: string;
  accentColor: string;
  label?: string;
}

export interface TrafficLane {
  id: string;
  axis: 'x' | 'z';
  coord: number; // Fixed coordinate (x for N/S lane, z for E/W lane)
  dir: 1 | -1; // +1 or -1 along the moving axis
  min: number;
  max: number;
}

export function isOnRoad(x: number, z: number): boolean {
  for (const rc of ROAD_COORDS) {
    if (Math.abs(x - rc) <= ROAD_HALF_WIDTH && z >= -195 && z <= 190) return true;
    if (Math.abs(z - rc) <= ROAD_HALF_WIDTH && x >= -195 && x <= 195) return true;
  }
  return false;
}

export function isOnSidewalk(x: number, z: number): boolean {
  if (isOnRoad(x, z)) return false;
  for (const rc of ROAD_COORDS) {
    if (Math.abs(x - rc) <= BLOCK_MARGIN && z >= -195 && z <= 192) return true;
    if (Math.abs(z - rc) <= BLOCK_MARGIN && x >= -195 && x <= 195) return true;
  }
  return false;
}

/**
 * Returns ground elevation at world (x, z).
 * - Bridge deck along z = -120 across x = [-45, 45] rises smoothly up to y = 4.4m.
 * - Sidewalks sit at y = 0.10m, roads at y = 0m.
 * - Beach slopes gently down toward ocean south of BEACH_START_Z.
 */
export function groundHeightAt(x: number, z: number, currentY = 0): number {
  // Highway bridge overpass along z = -120 between x = -50 and x = 50
  // Only elevate player/vehicle onto bridge deck if approaching along z=-120 or already above 1.8m
  if (Math.abs(z - -120) <= ROAD_HALF_WIDTH + 0.5 && Math.abs(x) <= 52) {
    const absX = Math.abs(x);
    let bridgeH = 0;
    if (absX <= 22) {
      bridgeH = 4.2;
    } else {
      const t = 1 - (absX - 22) / 30;
      bridgeH = 4.2 * Math.max(0, Math.min(1, t * t * (3 - 2 * t)));
    }
    // If entity is near x=0 underpass (below 1.8m) and moving N/S, stay under bridge
    if (absX < 14 && currentY < 1.8) {
      return 0;
    }
    return bridgeH;
  }

  if (z > BEACH_START_Z) {
    const t = Math.min(1.5, (z - BEACH_START_Z) / 28);
    return -t * 1.4;
  }

  if (isOnRoad(x, z)) return 0;
  if (isOnSidewalk(x, z)) return 0.1;
  return 0.08;
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (z > 145) return 'waterfront';
  if (Math.abs(z + 120) < 12) return 'highway';
  if (x < -100 && z < -80) return 'airport';
  if (x < -90 && z >= 20) return 'industrial';
  if (x >= -95 && x < -25 && z >= -95 && z <= 90) return 'civic';
  if (x > 25 && z >= -95 && z <= 25) return 'shopping';
  if (x > 40 && z < -95) return 'residential';
  if (x > 40 && z > 25 && z <= 145) return 'residential';
  return 'downtown';
}

export function buildCityData(): {
  buildings: BuildingFootprint[];
  colliders: AABBCollider[];
  spots: InteractiveSpot[];
  trafficLanes: TrafficLane[];
  parkAreas: { x: number; z: number; w: number; d: number }[];
  treePositions: { x: number; z: number; scale: number; kind: 'oak' | 'palm' }[];
} {
  const buildings: BuildingFootprint[] = [];
  const colliders: AABBCollider[] = [];
  const spots: InteractiveSpot[] = [];
  const parkAreas: { x: number; z: number; w: number; d: number }[] = [];
  const treePositions: { x: number; z: number; scale: number; kind: 'oak' | 'palm' }[] = [];

  const addBuilding = (b: BuildingFootprint) => {
    buildings.push(b);
    colliders.push({
      id: `b_${b.id}`,
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
      height: b.h,
      kind: 'building',
    });
  };

  // --- 1. DOWNTOWN BUSINESS DISTRICT (around x=0, z=-60..60) ---
  // Iconic Downtown Spire Landmark visible at spawn (facing North from (8, 22))
  addBuilding({
    id: 'downtown_spire',
    x: -24,
    z: -30,
    w: 22,
    d: 22,
    h: 58,
    district: 'downtown',
    style: 'skyscraper',
    color: '#1e3a5f',
    accentColor: '#38bdf8',
    label: 'Apex Trade Tower',
  });
  addBuilding({
    id: 'downtown_tower_e',
    x: 30,
    z: -30,
    w: 24,
    d: 20,
    h: 44,
    district: 'downtown',
    style: 'skyscraper',
    color: '#334155',
    accentColor: '#60a5fa',
    label: 'Metro Financial Center',
  });
  addBuilding({
    id: 'downtown_tower_nw',
    x: -30,
    z: -90,
    w: 24,
    d: 22,
    h: 48,
    district: 'downtown',
    style: 'skyscraper',
    color: '#1e293b',
    accentColor: '#22d3ee',
  });
  addBuilding({
    id: 'downtown_tower_ne',
    x: 30,
    z: -90,
    w: 22,
    d: 22,
    h: 38,
    district: 'downtown',
    style: 'skyscraper',
    color: '#475569',
    accentColor: '#fbbf24',
  });
  addBuilding({
    id: 'downtown_plaza_s',
    x: 32,
    z: 30,
    w: 22,
    d: 20,
    h: 34,
    district: 'downtown',
    style: 'skyscraper',
    color: '#1f2937',
    accentColor: '#a78bfa',
  });

  // --- 2. SHOPPING MALL & RESTAURANTS (x=60..120, z=-90..0) ---
  addBuilding({
    id: 'grand_mall',
    x: 90,
    z: -28,
    w: 32,
    d: 26,
    h: 15,
    district: 'shopping',
    style: 'mall',
    color: '#e2e8f0',
    accentColor: '#ec4899',
    label: 'Grand Metro Mall',
  });
  addBuilding({
    id: 'bistro_row',
    x: 84,
    z: -86,
    w: 24,
    d: 18,
    h: 10,
    district: 'shopping',
    style: 'restaurant',
    color: '#fef3c7',
    accentColor: '#ef4444',
    label: 'Grand Bistro & Cafe',
  });
  addBuilding({
    id: 'boutique_shop',
    x: 92,
    z: 28,
    w: 20,
    d: 18,
    h: 11,
    district: 'shopping',
    style: 'shop',
    color: '#f1f5f9',
    accentColor: '#8b5cf6',
    label: 'Vogue Urban Apparel',
  });

  // --- 3. CIVIC & TRANSIT HUB (Hospital, Police Station, Railway Station) ---
  addBuilding({
    id: 'metro_hospital',
    x: -90,
    z: -28,
    w: 30,
    d: 24,
    h: 20,
    district: 'civic',
    style: 'hospital',
    color: '#f8fafc',
    accentColor: '#ef4444',
    label: 'Metro General Hospital',
  });
  addBuilding({
    id: 'police_hq',
    x: -90,
    z: -88,
    w: 24,
    d: 20,
    h: 14,
    district: 'civic',
    style: 'police',
    color: '#cbd5e1',
    accentColor: '#2563eb',
    label: 'Central Police Precinct',
  });
  addBuilding({
    id: 'railway_station',
    x: -90,
    z: 32,
    w: 32,
    d: 22,
    h: 13,
    district: 'civic',
    style: 'railway',
    color: '#d6d3d1',
    accentColor: '#f59e0b',
    label: 'Central Railway Terminal',
  });

  // --- 4. INDUSTRIAL & GARAGE & PETROL STATIONS ---
  addBuilding({
    id: 'industrial_depot',
    x: -152,
    z: 92,
    w: 32,
    d: 24,
    h: 14,
    district: 'industrial',
    style: 'industrial',
    color: '#78716c',
    accentColor: '#f97316',
    label: 'Harbor Freight Depot',
  });
  addBuilding({
    id: 'industrial_plant',
    x: -152,
    z: -28,
    w: 28,
    d: 24,
    h: 18,
    district: 'industrial',
    style: 'industrial',
    color: '#57534e',
    accentColor: '#eab308',
  });
  addBuilding({
    id: 'auto_garage',
    x: -148,
    z: 28,
    w: 24,
    d: 20,
    h: 10,
    district: 'industrial',
    style: 'garage',
    color: '#334155',
    accentColor: '#38bdf8',
    label: 'Metro Auto Garage',
  });
  addBuilding({
    id: 'petrol_west',
    x: -32,
    z: 92,
    w: 16,
    d: 14,
    h: 6,
    district: 'downtown',
    style: 'petrol',
    color: '#f8fafc',
    accentColor: '#16a34a',
    label: 'EcoFuel Station West',
  });
  addBuilding({
    id: 'petrol_east',
    x: 88,
    z: 92,
    w: 16,
    d: 14,
    h: 6,
    district: 'residential',
    style: 'petrol',
    color: '#f8fafc',
    accentColor: '#ef4444',
    label: 'Apex Fuel & Wash',
  });

  // --- 5. AIRPORT (x=-155, z=-155) ---
  addBuilding({
    id: 'airport_terminal',
    x: -150,
    z: -152,
    w: 32,
    d: 20,
    h: 14,
    district: 'airport',
    style: 'airport',
    color: '#e2e8f0',
    accentColor: '#0284c7',
    label: 'Metro International Airport',
  });

  // --- 6. RESIDENTIAL & LUXURY APARTMENTS & PARKS ---
  addBuilding({
    id: 'luxury_apartments_1',
    x: 150,
    z: 88,
    w: 24,
    d: 22,
    h: 28,
    district: 'residential',
    style: 'apartment',
    color: '#e7e5e4',
    accentColor: '#0ea5e9',
    label: 'Bellevue Luxury Towers',
  });
  addBuilding({
    id: 'suburban_house_1',
    x: 150,
    z: -90,
    w: 18,
    d: 16,
    h: 8,
    district: 'residential',
    style: 'house',
    color: '#fef3c7',
    accentColor: '#b45309',
  });
  addBuilding({
    id: 'suburban_house_2',
    x: 92,
    z: -152,
    w: 18,
    d: 16,
    h: 8,
    district: 'residential',
    style: 'house',
    color: '#e0f2fe',
    accentColor: '#0369a1',
  });
  addBuilding({
    id: 'suburban_house_3',
    x: 32,
    z: 150,
    w: 20,
    d: 16,
    h: 9,
    district: 'waterfront',
    style: 'house',
    color: '#ffedd5',
    accentColor: '#ea580c',
  });
  addBuilding({
    id: 'harbor_cafe',
    x: -32,
    z: 152,
    w: 20,
    d: 16,
    h: 9,
    district: 'waterfront',
    style: 'restaurant',
    color: '#f8fafc',
    accentColor: '#06b6d4',
    label: 'Boardwalk Grill',
  });

  // --- 6B. SUNSHORE COAST EXPANSION (original tropical open-world district) ---
  // A marina, resort strip and hillside homes give the waterfront a denser,
  // explorable coastal-city feel without copying another game's map.
  addBuilding({
    id: 'sunshore_marina_club',
    x: -150,
    z: 150,
    w: 28,
    d: 22,
    h: 12,
    district: 'waterfront',
    style: 'restaurant',
    color: '#f1f5f9',
    accentColor: '#0e7490',
    label: 'Sunshore Marina Club',
  });
  addBuilding({
    id: 'oceanview_resort',
    x: 90,
    z: 150,
    w: 30,
    d: 22,
    h: 26,
    district: 'waterfront',
    style: 'apartment',
    color: '#fef3c7',
    accentColor: '#0891b2',
    label: 'Oceanview Resort',
  });
  addBuilding({
    id: 'palm_bay_villas',
    x: 150,
    z: 150,
    w: 24,
    d: 20,
    h: 10,
    district: 'waterfront',
    style: 'house',
    color: '#ffedd5',
    accentColor: '#c2410c',
    label: 'Palm Bay Villas',
  });
  addBuilding({
    id: 'coastal_market',
    x: -90,
    z: 150,
    w: 22,
    d: 18,
    h: 9,
    district: 'waterfront',
    style: 'shop',
    color: '#e0f2fe',
    accentColor: '#0284c7',
    label: 'Coastal Market',
  });
  addBuilding({
    id: 'midtown_cinema',
    x: 150,
    z: -30,
    w: 24,
    d: 20,
    h: 13,
    district: 'shopping',
    style: 'shop',
    color: '#312e81',
    accentColor: '#f472b6',
    label: 'Starlight Cinema',
  });
  addBuilding({
    id: 'northside_lofts',
    x: 90,
    z: -150,
    w: 24,
    d: 20,
    h: 18,
    district: 'residential',
    style: 'apartment',
    color: '#cbd5e1',
    accentColor: '#64748b',
    label: 'Northside Lofts',
  });
  addBuilding({
    id: 'civic_fire_station',
    x: -30,
    z: 150,
    w: 22,
    d: 18,
    h: 10,
    district: 'civic',
    style: 'shop',
    color: '#fee2e2',
    accentColor: '#dc2626',
    label: 'Waterfront Fire Station',
  });

  // Add all purchasable/rentable properties as distinct buildings + interactive spots
  for (const prop of PROPERTY_CATALOG) {
    addBuilding({
      id: `prop_bldg_${prop.id}`,
      x: prop.x,
      z: prop.z,
      w: prop.kind === 'mansion' ? 24 : prop.kind === 'penthouse' ? 22 : 18,
      d: prop.kind === 'mansion' ? 20 : 16,
      h: prop.kind === 'penthouse' ? 32 : prop.kind === 'mansion' ? 12 : prop.kind === 'loft' ? 14 : 9,
      district: prop.district,
      style: prop.kind === 'penthouse' || prop.kind === 'apartment' ? 'apartment' : 'house',
      color: prop.kind === 'loft' ? '#b45309' : prop.kind === 'penthouse' ? '#334155' : '#f1f5f9',
      accentColor: prop.interiorAccent,
      label: prop.name,
    });

    spots.push({
      id: `spot_prop_${prop.id}`,
      kind: 'property',
      label: prop.name,
      x: prop.doorX,
      z: prop.doorZ,
      radius: 4.5,
      propertyId: prop.id,
    });
  }

  // --- 7. PARKS & PLAYGROUNDS ---
  parkAreas.push({ x: 150, z: -150, w: 36, d: 36 }); // Oakwood Central Park
  parkAreas.push({ x: 30, z: 90, w: 34, d: 34 }); // Midtown Green Park
  parkAreas.push({ x: -90, z: 90, w: 34, d: 34 }); // Civic Memorial Park

  // Trees around parks, sidewalks, and waterfront
  for (const park of parkAreas) {
    for (let dx = -12; dx <= 12; dx += 12) {
      for (let dz = -12; dz <= 12; dz += 12) {
        if (dx === 0 && dz === 0) continue; // Keep center playground/fountain clear
        treePositions.push({ x: park.x + dx, z: park.z + dz, scale: 0.9 + ((Math.abs(dx + dz) % 5) * 0.06), kind: 'oak' });
      }
    }
  }
  // Palm trees along the waterfront boardwalk (z = 190)
  for (let x = -170; x <= 170; x += 24) {
    if (ROAD_COORDS.some((rc) => Math.abs(x - rc) < 12)) continue;
    treePositions.push({ x, z: 189, scale: 1.05, kind: 'palm' });
  }
  // Street trees along central avenues (on sidewalk corners)
  for (const rx of [-60, 0, 60]) {
    for (const rz of [-60, 0, 60]) {
      treePositions.push({ x: rx + 10.5, z: rz + 13, scale: 0.85, kind: 'oak' });
      treePositions.push({ x: rx - 10.5, z: rz - 13, scale: 0.85, kind: 'oak' });
    }
  }

  // --- 8. INTERACTIVE CITY SPOTS ---
  spots.push(
    { id: 'spot_job_plaza', kind: 'job_hub', label: 'Downtown Job Kiosk', x: 0, z: -12, radius: 5.5 },
    { id: 'spot_job_mall', kind: 'job_hub', label: 'Mall Delivery Board', x: 74, z: -22, radius: 5.5 },
    { id: 'spot_petrol_w', kind: 'petrol', label: 'EcoFuel Station West', x: -24, z: 84, radius: 7.5 },
    { id: 'spot_petrol_e', kind: 'petrol', label: 'Apex Fuel & Wash', x: 80, z: 84, radius: 7.5 },
    { id: 'spot_garage_main', kind: 'garage', label: 'Metro Auto Garage', x: -132, z: 36, radius: 7.5 },
    { id: 'spot_shop_clothes', kind: 'shop_clothes', label: 'Vogue Urban Apparel', x: 78, z: 28, radius: 5.5 },
    { id: 'spot_shop_bistro', kind: 'shop_food', label: 'Grand Bistro & Cafe', x: 72, z: -80, radius: 5.5 },
    { id: 'spot_hospital', kind: 'hospital', label: 'Metro General Hospital', x: -72, z: -28, radius: 6 },
    { id: 'spot_police', kind: 'police', label: 'Central Police Precinct', x: -74, z: -84, radius: 5.5 }
  );

  // --- 9. TRAFFIC LANES (right-hand drive) ---
  const trafficLanes: TrafficLane[] = [];
  for (const rc of [-120, -60, 0, 60, 120]) {
    // North/South road at x = rc
    trafficLanes.push({ id: `ns_${rc}_s`, axis: 'z', coord: rc - 3.3, dir: 1, min: -182, max: 182 });
    trafficLanes.push({ id: `ns_${rc}_n`, axis: 'z', coord: rc + 3.3, dir: -1, min: -182, max: 182 });
    // East/West road at z = rc
    trafficLanes.push({ id: `ew_${rc}_e`, axis: 'x', coord: rc + 3.3, dir: 1, min: -182, max: 182 });
    trafficLanes.push({ id: `ew_${rc}_w`, axis: 'x', coord: rc - 3.3, dir: -1, min: -182, max: 182 });
  }

  return { buildings, colliders, spots, trafficLanes, parkAreas, treePositions };
}

export const CITY_DATA = buildCityData();
