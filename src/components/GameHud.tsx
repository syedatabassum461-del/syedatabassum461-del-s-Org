import React, { useEffect, useRef } from 'react';
import {
  Briefcase,
  Building2,
  Car,
  Fuel,
  Pause,
  Volume2,
  VolumeX,
  Wallet,
  CloudRain,
  Sun,
  Cloud,
  CloudFog,
  DoorOpen,
  Map,
} from 'lucide-react';
import { CITY_DATA, ROAD_COORDS } from '../game/cityLayout';
import { ActiveModal, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onInteractPrompt: () => void;
  onExitInterior: () => void;
  onOpenMap: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onOpenModal,
  onInteractPrompt,
  onExitInterior,
  onOpenMap,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw live tactical minimap
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.34; // world meters -> px

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    const toPx = (wx: number, wz: number): [number, number] => [
      (wx - hud.playerX) * scale,
      (wz - hud.playerZ) * scale,
    ];

    // Ocean band on minimap
    const [, waterY] = toPx(0, 200);
    if (waterY < half) {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(-half, waterY, size, half - waterY);
    }

    // Roads
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4.5;
    for (const rc of ROAD_COORDS) {
      const [rx, rz] = toPx(rc, rc);
      ctx.beginPath();
      ctx.moveTo(rx, -half - 20);
      ctx.lineTo(rx, waterY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-half - 20, rz);
      ctx.lineTo(half + 20, rz);
      ctx.stroke();
    }

    // Buildings
    ctx.fillStyle = '#475569';
    for (const b of CITY_DATA.buildings) {
      const [bx, bz] = toPx(b.x, b.z);
      if (Math.abs(bx) > half + 15 || Math.abs(bz) > half + 15) continue;
      ctx.fillRect(bx - (b.w * scale) / 2, bz - (b.d * scale) / 2, b.w * scale, b.d * scale);
    }

    // Interactive spots (Shops, Garages, Petrol, Properties)
    for (const spot of CITY_DATA.spots) {
      const [sx, sz] = toPx(spot.x, spot.z);
      if (Math.abs(sx) > half || Math.abs(sz) > half) continue;
      ctx.fillStyle =
        spot.kind === 'petrol'
          ? '#22c55e'
          : spot.kind === 'garage'
          ? '#38bdf8'
          : spot.kind === 'property'
          ? '#10b981'
          : spot.kind === 'job_hub'
          ? '#facc15'
          : '#c084fc';
      ctx.beginPath();
      ctx.arc(sx, sz, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waypoint / Mission Destination Marker
    if (hud.waypoint) {
      const [wx, wz] = toPx(hud.waypoint.x, hud.waypoint.z);
      const clampedX = Math.max(-half + 6, Math.min(half - 6, wx));
      const clampedZ = Math.max(-half + 6, Math.min(half - 6, wz));
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(clampedX, clampedZ, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player Arrow at center
    ctx.save();
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [hud.playerX, hud.playerZ, hud.playerYaw, hud.waypoint]);

  const WeatherIcon =
    hud.weather === 'rainy'
      ? CloudRain
      : hud.weather === 'cloudy'
      ? Cloud
      : hud.weather === 'foggy'
      ? CloudFog
      : Sun;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none p-3 sm:p-5 flex flex-col justify-between">
      {/* TOP BAR: Minimap (Left), Active Mission (Center), Stats & Utility Icons (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Minimap + District/Clock */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="relative rounded-xl overflow-hidden border-2 border-slate-700/90 bg-slate-950/90 shadow-lg w-[112px] h-[112px] sm:w-[136px] sm:h-[136px]">
            <canvas
              ref={minimapRef}
              width={136}
              height={136}
              className="w-full h-full block"
              aria-label="City Mini-map"
            />
            <span className="absolute top-1 left-1.5 text-[10px] font-bold tracking-wider text-slate-300">
              N
            </span>
          </div>
          <div className="bg-slate-950/90 border border-slate-700/80 rounded-lg px-2.5 py-1 flex items-center gap-2 text-xs shadow">
            <WeatherIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-mono tabular-nums text-slate-200 font-semibold">
              {formatClock(hud.worldTimeHours)}
            </span>
            <span className="text-slate-400 hidden sm:inline truncate max-w-[230px]">
              {hud.insidePropertyId ? 'Inside Property' : hud.districtLabel}
            </span>
          </div>
        </div>

        {/* Top-Center: Active Mission Objective Strip */}
        {hud.activeMission && (
          <div className="bg-slate-950/90 border border-amber-500/70 rounded-xl px-3.5 py-2 shadow-lg max-w-xs sm:max-w-md text-center pointer-events-auto">
            <div className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-wider text-amber-400 font-bold">
              <span>{hud.activeMission.def.title}</span>
              {hud.activeMission.timeRemainingSec !== null && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 tabular-nums">
                  {Math.max(0, Math.ceil(hud.activeMission.timeRemainingSec))}s
                </span>
              )}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-100 mt-0.5">
              {hud.activeMission.objective.label}{' '}
              <span className="text-sky-300 tabular-nums">
                ({hud.activeMission.distanceMeters}m)
              </span>
            </div>
          </div>
        )}

        {/* Top-Right: Money, Health/Stamina, and Quick Utility Buttons */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          <div className="bg-slate-950/90 border border-slate-700/80 rounded-xl px-3 py-2 shadow-lg flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenModal('economy')}
              aria-label="Open Economy Ledger"
              className="flex items-center gap-1.5 text-emerald-400 font-extrabold text-base sm:text-xl tabular-nums hover:text-emerald-300 cursor-pointer"
            >
              <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
              ${hud.money.toLocaleString()}
            </button>

            <div className="w-20 sm:w-28 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-rose-400 w-5">HP</span>
                <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-sky-400 w-5">ST</span>
                <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-150"
                    style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Utility Buttons */}
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onOpenMap} aria-label="Open City Road Map" title="City Road Map" className="h-9 px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-emerald-500/70 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer">
              <Map className="w-4 h-4" />
              <span className="hidden sm:inline">Map</span>
            </button>
            {hud.insidePropertyId && (
              <button
                type="button"
                onClick={onExitInterior}
                aria-label="Exit Property"
                className="h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                Exit
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenModal('jobs')}
              aria-label="Jobs and Missions"
              title="Jobs & Missions"
              className="h-9 px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-amber-300 text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Briefcase className="w-4 h-4" />
              <span className="hidden sm:inline">Jobs</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('garage')}
              aria-label="Vehicle Garage"
              title="Garage"
              className="h-9 px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-sky-300 text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Car className="w-4 h-4" />
              <span className="hidden sm:inline">Garage</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('properties')}
              aria-label="Real Estate Properties"
              title="Properties"
              className="h-9 px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline">Homes</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="w-9 h-9 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center shadow cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game"
              className="w-9 h-9 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center shadow cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR: Transient Contextual Prompt (Center) + Speedometer/Fuel (Right) */}
      <div className="flex items-end justify-between gap-4">
        <div className="w-24" />

        {/* Contextual Action Prompt */}
        {hud.nearbyPrompt && (
          <button
            type="button"
            onClick={onInteractPrompt}
            className="pointer-events-auto bg-slate-950/92 hover:bg-slate-900 border border-amber-400/75 text-slate-100 px-4 py-2 rounded-xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-bold cursor-pointer mb-1"
          >
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black">
              {hud.nearbyPrompt.key}
            </span>
            <span>{hud.nearbyPrompt.label}</span>
          </button>
        )}

        {/* Vehicle Speedometer & Fuel Gauge */}
        {hud.inVehicle ? (
          <div className="bg-slate-950/90 border border-slate-700/80 rounded-xl px-4 py-2.5 shadow-xl min-w-[148px] text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold truncate">
              {hud.vehicleName}
            </div>
            <div className="flex items-baseline justify-end gap-1 mt-0.5">
              <span className="text-3xl font-black tabular-nums text-amber-400 leading-none">
                {hud.speedKmh}
              </span>
              <span className="text-xs font-bold text-slate-400">KM/H</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <Fuel className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    hud.fuel / Math.max(1, hud.maxFuel) < 0.2 ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.fuel / Math.max(1, hud.maxFuel)) * 100))}%`,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-300">
                {hud.fuel}L
              </span>
            </div>
          </div>
        ) : (
          <div className="w-24" />
        )}
      </div>
    </div>
  );
};
