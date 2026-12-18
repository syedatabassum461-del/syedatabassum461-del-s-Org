import React, { useEffect, useRef } from 'react';
import { X, MapPin } from 'lucide-react';
import { CITY_DATA, ROAD_COORDS, WORLD_MIN, WORLD_MAX } from '../game/cityLayout';
import { HudSnapshot } from '../game/types';

interface FullCityMapProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const FullCityMap: React.FC<FullCityMapProps> = ({ hud, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const size = 900;
    const pad = 34;
    const span = WORLD_MAX - WORLD_MIN;
    const scale = (size - pad * 2) / span;
    const px = (x: number) => pad + (x - WORLD_MIN) * scale;
    const pz = (z: number) => pad + (z - WORLD_MIN) * scale;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, size, size);

    // City blocks / ground
    ctx.fillStyle = '#263449';
    ctx.fillRect(px(WORLD_MIN), pz(WORLD_MIN), span * scale, span * scale);

    // Beach and ocean
    ctx.fillStyle = '#d6b978';
    ctx.fillRect(px(WORLD_MIN), pz(192), span * scale, (WORLD_MAX - 192) * scale);
    ctx.fillStyle = '#075985';
    ctx.fillRect(px(WORLD_MIN), pz(212), span * scale, (WORLD_MAX - 212) * scale);

    // Road grid from the actual city layout
    ctx.strokeStyle = '#a8b4c5';
    ctx.lineWidth = 15 * scale;
    ctx.lineCap = 'butt';
    for (const road of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(px(road), pz(-195));
      ctx.lineTo(px(road), pz(190));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px(-195), pz(road));
      ctx.lineTo(px(195), pz(road));
      ctx.stroke();
    }

    // Road center markings
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([9, 8]);
    for (const road of ROAD_COORDS) {
      ctx.beginPath();
      ctx.moveTo(px(road), pz(-195));
      ctx.lineTo(px(road), pz(190));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px(-195), pz(road));
      ctx.lineTo(px(195), pz(road));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Buildings
    for (const building of CITY_DATA.buildings) {
      const w = building.w * scale;
      const h = building.d * scale;
      ctx.fillStyle = building.color || '#64748b';
      ctx.fillRect(px(building.x) - w / 2, pz(building.z) - h / 2, w, h);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(px(building.x) - w / 2, pz(building.z) - h / 2, w, h);
    }

    // Useful locations
    for (const spot of CITY_DATA.spots) {
      ctx.fillStyle = spot.kind === 'petrol' ? '#22c55e'
        : spot.kind === 'garage' ? '#38bdf8'
        : spot.kind === 'property' ? '#34d399'
        : spot.kind === 'job_hub' ? '#facc15'
        : '#c084fc';
      ctx.beginPath();
      ctx.arc(px(spot.x), pz(spot.z), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Mission waypoint
    if (hud.waypoint) {
      ctx.beginPath();
      ctx.arc(px(hud.waypoint.x), pz(hud.waypoint.z), 12, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#fff7cc';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Player location + heading
    ctx.save();
    ctx.translate(px(hud.playerX), pz(hud.playerZ));
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('N', size - 48, 42);
  }, [hud.playerX, hud.playerZ, hud.playerYaw, hud.waypoint]);

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-full rounded-2xl overflow-hidden border border-slate-600 bg-slate-900 shadow-2xl flex flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-700">
          <div>
            <h2 className="text-white font-black text-lg sm:text-xl">CITY ROAD MAP</h2>
            <p className="text-slate-400 text-xs">Live player position • Roads • Buildings • Locations</p>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center" aria-label="Close map">
            <X className="w-5 h-5" />
          </button>
        </header>
        <div className="p-2 sm:p-4 overflow-auto">
          <canvas ref={canvasRef} width={900} height={900} className="block w-full max-h-[68vh] object-contain rounded-xl bg-slate-950" aria-label="Full city road map" />
        </div>
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-t border-slate-700 text-xs text-slate-300">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-rose-500" /> You</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-yellow-400" /> Mission</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-sky-400" /> Garage</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500" /> Petrol / Homes</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-purple-400" /> Shops</span>
        </footer>
      </div>
    </div>
  );
};
