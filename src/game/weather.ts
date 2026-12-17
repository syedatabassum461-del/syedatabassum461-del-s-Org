import * as THREE from 'three';
import { CitySceneHandles } from './cityBuilder';
import { TimeOfDayPreset, WeatherType } from './types';

export interface WeatherSystem {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rainPoints: THREE.Points;
  update: (
    dt: number,
    worldTimeHours: number,
    weather: WeatherType,
    focusX: number,
    focusZ: number,
    city: CitySceneHandles,
    scene: THREE.Scene
  ) => { lightsOn: boolean; rainIntensity: number };
}

export function resolveTimeHours(preset: TimeOfDayPreset, currentHours: number, dt: number): number {
  switch (preset) {
    case 'sunrise':
      return 6.2;
    case 'morning':
      return 10.0;
    case 'afternoon':
      return 15.0;
    case 'sunset':
      return 18.4;
    case 'night':
      return 22.5;
    case 'dynamic':
    default:
      // 1 full day-night cycle every ~6 minutes of play
      return (currentHours + dt * (24 / 360)) % 24;
  }
}

export function createWeatherSystem(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): WeatherSystem {
  const sunLight = new THREE.DirectionalLight('#fffbeb', 1.8);
  sunLight.position.set(80, 120, 60);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    const d = 85;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 260;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#93c5fd', '#334155', 0.75);
  scene.add(hemiLight);

  scene.fog = new THREE.FogExp2('#93c5fd', 0.0022);
  scene.background = new THREE.Color('#93c5fd');

  // Pooled Rain Particle System (zero GC inside frame loop)
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 35;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#cbd5e1',
    size: 0.28,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);

  const skyColor = new THREE.Color();
  const sunColor = new THREE.Color();
  const fogColor = new THREE.Color();

  const update = (
    dt: number,
    worldTimeHours: number,
    weather: WeatherType,
    focusX: number,
    focusZ: number,
    city: CitySceneHandles,
    targetScene: THREE.Scene
  ) => {
    const clampedDt = Math.min(dt, 0.05);
    // Sun elevation angle from hour (6 = horizon east, 12 = zenith, 18 = horizon west)
    const dayAngle = ((worldTimeHours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(dayAngle);
    const sunX = Math.cos(dayAngle);
    const daylight = THREE.MathUtils.clamp((sunY + 0.15) / 0.65, 0, 1);
    const isSunsetOrRise = Math.abs(sunY) < 0.26 && sunY > -0.2;

    // Position directional sun light around focus target so shadows stay crisp near player
    sunLight.position.set(
      focusX + sunX * 110,
      Math.max(18, sunY * 130 + 25),
      focusZ + 45
    );
    sunLight.target.position.set(focusX, 0, focusZ);
    sunLight.target.updateMatrixWorld();

    // Base sky & sun hues by time of day
    if (daylight < 0.15) {
      skyColor.set('#0b132b');
      sunColor.set('#93c5fd'); // Moonlight
    } else if (isSunsetOrRise) {
      skyColor.set('#fb923c').lerp(new THREE.Color('#38bdf8'), 0.32);
      sunColor.set('#fdba74');
    } else {
      skyColor.set('#7dd3fc');
      sunColor.set('#fffbeb');
    }

    // Weather modulation
    let fogDensity = 0.0021;
    let sunMult = 1.0;
    let rainIntensity = 0;

    if (weather === 'cloudy') {
      skyColor.lerp(new THREE.Color('#94a3b8'), 0.58);
      fogDensity = 0.0036;
      sunMult = 0.65;
    } else if (weather === 'rainy') {
      skyColor.lerp(new THREE.Color('#475569'), 0.72);
      fogDensity = 0.0052;
      sunMult = 0.45;
      rainIntensity = 1;
    } else if (weather === 'foggy') {
      skyColor.lerp(new THREE.Color('#cbd5e1'), 0.75);
      fogDensity = 0.0115;
      sunMult = 0.55;
    }

    sunLight.color.copy(sunColor);
    sunLight.intensity = (0.35 + daylight * 1.65) * sunMult;
    hemiLight.intensity = (0.32 + daylight * 0.55) * (weather === 'rainy' ? 0.75 : 1);
    hemiLight.color.copy(skyColor);

    fogColor.copy(skyColor);
    (targetScene.background as THREE.Color).copy(skyColor);
    if (targetScene.fog instanceof THREE.FogExp2) {
      targetScene.fog.color.copy(fogColor);
      targetScene.fog.density = fogDensity;
    }

    // Physically-plausible surface response: rain darkens asphalt and creates broad,
    // soft highlights; dry asphalt remains rough rather than looking like polished metal.
    const wetRoad = weather === 'rainy';
    city.roadMaterial.roughness = wetRoad ? 0.22 : 0.82;
    city.roadMaterial.metalness = wetRoad ? 0.14 : 0.025;
    city.roadMaterial.envMapIntensity = wetRoad ? 1.35 : 0.55;

    // Keep glass facades reflective but not mirror-like.
    city.glassMaterial.roughness = 0.28;
    city.glassMaterial.metalness = 0.32;
    city.glassMaterial.envMapIntensity = 1.15;

    // Night lighting: headlights, street lamps, skyscraper windows
    const lightsOn = daylight < 0.35 || weather === 'rainy' || weather === 'foggy';
    city.streetBulbMaterial.emissiveIntensity = lightsOn ? 2.4 : 0.08;
    city.glassMaterial.emissiveIntensity = daylight < 0.3 ? 1.15 : 0.1;

    // Rain particle update
    rainPoints.visible = rainIntensity > 0;
    if (rainPoints.visible) {
      rainPoints.position.set(focusX, 0, focusZ);
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= 28 * clampedDt;
        arr[i * 3] -= 3.5 * clampedDt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 35;
          arr[i * 3] = (Math.random() - 0.5) * 90;
        }
      }
      posAttr.needsUpdate = true;
    }

    return { lightsOn, rainIntensity };
  };

  return { sunLight, hemiLight, rainPoints, update };
}
