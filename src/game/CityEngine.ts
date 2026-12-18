import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CityAIManager } from './ai';
import { SoundEngine } from './audio';
import { buildCityEnvironment, CitySceneHandles } from './cityBuilder';
import { CITY_DATA, getDistrictAt, groundHeightAt } from './cityLayout';
import {
  DISTRICT_LABELS,
  MISSION_CATALOG,
  PROPERTY_CATALOG,
  VEHICLE_CATALOG,
} from './data';
import {
  completeMissionReward,
  evaluateMissionProgress,
  saveToLocalStorage,
} from './economy';
import {
  buildPlayerRig,
  buildPropertyInteriorGroup,
  buildVehicleRig,
  PlayerRig,
  VehicleRig,
} from './models';
import {
  PlayerBodyState,
  stepPlayerPhysics,
  stepVehiclePhysics,
  VehicleBodyState,
} from './physics';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveMissionState,
  GamePhase,
  HudSnapshot,
  InteractiveSpot,
  QualityPreset,
  SaveData,
  VehicleSpec,
  VehicleUpgrades,
} from './types';
import { createWeatherSystem, resolveTimeHours, WeatherSystem } from './weather';

interface WorldVehicleEntity {
  id: string;
  spec: VehicleSpec;
  body: VehicleBodyState;
  rig: VehicleRig;
  upgrades: VehicleUpgrades;
  isPlayerOwned: boolean;
}

export interface MobileInputState {
  moveX: number;
  moveY: number;
  run: boolean;
  jump: boolean;
  crouch: boolean;
  throttle: number;
  brake: number;
  steer: number; // -1..1
  handbrake: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onSaveSync: (save: SaveData) => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warn') => void;
  onOpenSpotModal: (spot: InteractiveSpot) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class CityEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextureSet;
  private cityHandles: CitySceneHandles;
  private weatherSystem: WeatherSystem;
  private aiManager: CityAIManager;
  public sound: SoundEngine;

  private playerRig: PlayerRig;
  private playerBody: PlayerBodyState;
  private worldVehicles: WorldVehicleEntity[] = [];
  private currentVehicle: WorldVehicleEntity | null = null;

  private interiorGroup: THREE.Group | null = null;
  private insidePropertyId: string | null = null;
  private exteriorReturnPos = { x: 8, y: 0.1, z: 22 };

  private saveData: SaveData;
  private phase: GamePhase = 'title';
  private activeMission: ActiveMissionState | null = null;
  private customWaypoint: { x: number; z: number; label: string } | null = null;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mobileInput: MobileInputState = {
    moveX: 0,
    moveY: 0,
    run: false,
    jump: false,
    crouch: false,
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
  };

  // Camera state
  private camYaw = Math.PI;
  private camPitch = 0.22;
  private camDistance = 4.8;
  private draggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private cameraTrauma = 0;
  private hitstopTimer = 0;

  // Loop & timers
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private hudEmitAccum = 0;
  private autoSaveAccum = 0;
  private footstepAccum = 0;
  private weatherShiftAccum = 0;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    initialPhase: GamePhase,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.saveData = initialSave;
    this.phase = initialPhase;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();

    // Detect software WebGL once cleanly
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;\n    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQualityPreset(initialSave.settings.quality);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Outdoor city lighting: hemisphere fill + warm sun direction.
    this.scene.background = new THREE.Color('#9bb9cf');
    this.scene.fog = new THREE.Fog('#9bb9cf', 190, 520);
    const skyFill = new THREE.HemisphereLight(0xd8eaff, 0x555044, 1.05);
    this.scene.add(skyFill);
    const sunLight = new THREE.DirectionalLight(0xffe2bd, 2.15);
    sunLight.position.set(-110, 180, 95);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -230;
    sunLight.shadow.camera.right = 230;
    sunLight.shadow.camera.top = 230;
    sunLight.shadow.camera.bottom = -230;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 480;
    sunLight.shadow.bias = -0.00018;
    this.scene.add(sunLight);
    const coolBounce = new THREE.DirectionalLight(0x9fc9ff, 0.32);
    coolBounce.position.set(120, 55, -140);
    this.scene.add(coolBounce);
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      550
    );

    // Mandatory studio environment map via PMREM RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cityHandles = buildCityEnvironment(this.textures, this.isSoftwareGl);
    this.scene.add(this.cityHandles.cityGroup);

    this.weatherSystem = createWeatherSystem(this.scene, this.isSoftwareGl);
    this.aiManager = new CityAIManager(this.textures.contactShadowTex);
    this.scene.add(this.aiManager.group);

    // Player body + 3D rig
    this.playerBody = {
      x: initialSave.playerPos.x,
      y: initialSave.playerPos.y,
      z: initialSave.playerPos.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: initialSave.playerPos.yaw,
      grounded: true,
      coyoteTimer: 0.1,
      jumpBufferTimer: 0,
      crouching: false,
      stamina: initialSave.stamina,
      health: initialSave.health,
      walkCycleDist: 0,
      squashY: 1,
    };
    this.playerRig = buildPlayerRig(initialSave.customization, this.textures.contactShadowTex);
    this.playerRig.root.position.set(this.playerBody.x, this.playerBody.y, this.playerBody.z);
    this.playerRig.root.rotation.y = this.playerBody.yaw;
    this.scene.add(this.playerRig.root);
    this.camYaw = this.playerBody.yaw + Math.PI;

    // Spawn player's active owned vehicle + a couple of interactive city vehicles
    this.spawnInitialVehicles();

    // Sync initial audio volumes
    this.sound.setVolumes(
      initialSave.settings.masterVolume,
      initialSave.settings.sfxVolume,
      initialSave.settings.musicVolume,
      initialSave.settings.muted
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHudSnapshot();
    this.tick();
  }

  private spawnInitialVehicles() {
    const activeOwned =
      this.saveData.ownedVehicles.find((v) => v.specId === this.saveData.activeVehicleSpecId) ??
      this.saveData.ownedVehicles[0];
    const activeSpec =
      VEHICLE_CATALOG.find((s) => s.id === activeOwned.specId) ?? VEHICLE_CATALOG[3];

    this.spawnWorldVehicle(
      'player_active_car',
      activeSpec,
      activeOwned.color,
      activeOwned.fuel,
      activeOwned.upgrades,
      this.playerBody.x + 6,
      this.playerBody.z - 8,
      Math.PI,
      true
    );

    // Parked city vehicles at logical locations for free exploration
    const extras: [string, number, number, number][] = [
      ['city_taxi', -10, -10, Math.PI / 2],
      ['vespa_breeze', 68, -42, Math.PI],
      ['apex_gt', -126, 40, Math.PI / 2],
      ['summit_suv', 132, -46, -Math.PI / 2],
    ];
    extras.forEach(([specId, x, z, yaw], i) => {
      if (specId === activeSpec.id) return;
      const spec = VEHICLE_CATALOG.find((s) => s.id === specId);
      if (!spec) return;
      this.spawnWorldVehicle(
        `city_parked_${i}`,
        spec,
        spec.defaultColor,
        spec.fuelCapacity,
        { engineLevel: 1, handlingLevel: 1, turboLevel: 0 },
        x,
        z,
        yaw,
        false
      );
    });
  }

  private spawnWorldVehicle(
    id: string,
    spec: VehicleSpec,
    color: string,
    fuel: number,
    upgrades: VehicleUpgrades,
    x: number,
    z: number,
    yaw: number,
    isPlayerOwned: boolean
  ): WorldVehicleEntity {
    const y = groundHeightAt(x, z, 0.2);
    const rig = buildVehicleRig(spec, color, this.textures.contactShadowTex, isPlayerOwned);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);

    const entity: WorldVehicleEntity = {
      id,
      spec,
      rig,
      upgrades,
      isPlayerOwned,
      body: {
        specId: spec.id,
        x,
        y,
        z,
        yaw,
        speed: 0,
        steerAngle: 0,
        fuel,
        pitch: 0,
        roll: 0,
        wheelSpin: 0,
      },
    };
    this.worldVehicles.push(entity);
    return entity;
  }

  public applyQualityPreset(preset: QualityPreset) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxDpr = window.devicePixelRatio || 1;
    switch (preset) {
      case 'low':
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        break;
      case 'medium':
        this.renderer.setPixelRatio(Math.min(1.25, maxDpr));
        this.renderer.shadowMap.enabled = true;
        break;
      case 'high':
        this.renderer.setPixelRatio(Math.min(1.75, maxDpr));
        this.renderer.shadowMap.enabled = true;
        break;
      case 'ultra':
        this.renderer.setPixelRatio(Math.min(2.0, maxDpr));
        this.renderer.shadowMap.enabled = true;
        break;
    }
  }

  public setPhase(next: GamePhase) {
    this.phase = next;
    document.body.dataset.state = next;
    if (next === 'playing') {
      this.keys.clear();
      this.justPressed.clear();
      // Snap third-person camera behind player immediately on entering playing
      if (!this.currentVehicle && !this.insidePropertyId) {
        this.camYaw = this.playerBody.yaw + Math.PI;
        this.camPitch = 0.22;
        this.camDistance = 4.8;
        const targetH = 1.45;
        const horiz = Math.cos(this.camPitch) * this.camDistance;
        const vert = Math.sin(this.camPitch) * this.camDistance;
        this.camera.position.set(
          this.playerBody.x + Math.sin(this.camYaw) * horiz,
          this.playerBody.y + targetH + vert,
          this.playerBody.z + Math.cos(this.camYaw) * horiz
        );
        this.camera.lookAt(this.playerBody.x, this.playerBody.y + targetH, this.playerBody.z);
      }
    }
    this.callbacks.onPhaseChange(next);
    this.emitHudSnapshot();
  }

  public syncSaveData(nextSave: SaveData, respawnPlayer = false) {
    this.saveData = nextSave;
    this.applyQualityPreset(nextSave.settings.quality);
    this.sound.setVolumes(
      nextSave.settings.masterVolume,
      nextSave.settings.sfxVolume,
      nextSave.settings.musicVolume,
      nextSave.settings.muted
    );
    this.playerRig.updateAppearance(nextSave.customization);

    if (respawnPlayer) {
      if (this.currentVehicle) {
        this.exitVehicle();
      }
      this.playerBody.x = nextSave.playerPos.x;
      this.playerBody.y = nextSave.playerPos.y;
      this.playerBody.z = nextSave.playerPos.z;
      this.playerBody.yaw = nextSave.playerPos.yaw;
      this.playerBody.health = nextSave.health;
      this.playerBody.stamina = nextSave.stamina;
      this.camYaw = this.playerBody.yaw + Math.PI;
      const horiz = Math.cos(this.camPitch) * this.camDistance;
      const vert = Math.sin(this.camPitch) * this.camDistance;
      this.camera.position.set(
        this.playerBody.x + Math.sin(this.camYaw) * horiz,
        this.playerBody.y + 1.45 + vert,
        this.playerBody.z + Math.cos(this.camYaw) * horiz
      );
      this.camera.lookAt(this.playerBody.x, this.playerBody.y + 1.45, this.playerBody.z);
    }

    // Sync active owned vehicle model/color/fuel/upgrades
    const ownedRec = nextSave.ownedVehicles.find((v) => v.specId === nextSave.activeVehicleSpecId);
    const activeVeh = this.worldVehicles.find((v) => v.isPlayerOwned);
    if (ownedRec) {
      if (activeVeh && activeVeh.spec.id === ownedRec.specId) {
        activeVeh.rig.bodyPaintMat.color.set(ownedRec.color);
        activeVeh.body.fuel = ownedRec.fuel;
        activeVeh.upgrades = { ...ownedRec.upgrades };
      } else if (activeVeh) {
        // Replace player's active vehicle model near player
        const wasDriving = this.currentVehicle === activeVeh;
        const spawnX = wasDriving ? activeVeh.body.x : this.playerBody.x + 4.5;
        const spawnZ = wasDriving ? activeVeh.body.z : this.playerBody.z + 2;
        const spawnYaw = wasDriving ? activeVeh.body.yaw : this.playerBody.yaw;
        this.scene.remove(activeVeh.rig.root);
        this.worldVehicles = this.worldVehicles.filter((v) => v !== activeVeh);

        const newSpec = VEHICLE_CATALOG.find((s) => s.id === ownedRec.specId) ?? VEHICLE_CATALOG[3];
        const spawned = this.spawnWorldVehicle(
          'player_active_car',
          newSpec,
          ownedRec.color,
          ownedRec.fuel,
          ownedRec.upgrades,
          spawnX,
          spawnZ,
          spawnYaw,
          true
        );
        if (wasDriving) {
          this.currentVehicle = spawned;
        }
      }
    }

    // Refresh interior if currently inside a property
    if (this.insidePropertyId) {
      this.refreshInteriorScene(this.insidePropertyId);
    }

    this.emitHudSnapshot();
  }

  public startMission(missionId: string) {
    const def = MISSION_CATALOG.find((m) => m.id === missionId);
    if (!def) return;
    this.activeMission = {
      missionId: def.id,
      currentObjectiveIndex: 0,
      timeRemainingSec: def.timeLimitSec,
      startedAt: Date.now(),
    };
    const obj = def.objectives[0];
    this.customWaypoint = { x: obj.x, z: obj.z, label: obj.label };
    this.sound.playChime(true);
    this.callbacks.onToast(`Mission Started: ${def.title}`, 'info');
    this.emitHudSnapshot();
  }

  public cancelMission() {
    this.activeMission = null;
    this.customWaypoint = null;
    this.cityHandles.missionBeacon.visible = false;
    this.emitHudSnapshot();
  }

  public setWaypoint(x: number, z: number, label: string) {
    this.customWaypoint = { x, z, label };
    this.emitHudSnapshot();
  }

  public triggerInteractOrVehicle() {
    if (this.phase !== 'playing') return;
    if (this.insidePropertyId) {
      this.exitPropertyInterior();
      return;
    }
    if (this.currentVehicle) {
      this.exitVehicle();
      return;
    }
    const prompt = this.computeNearbyPrompt();
    if (!prompt) return;

    if (prompt.action === 'enter_vehicle' && prompt.vehicleSpecId) {
      const target = this.findNearestVehicle(5.0);
      if (target) this.enterVehicle(target);
    } else if (prompt.action === 'interact_spot' && prompt.spot) {
      this.callbacks.onOpenSpotModal(prompt.spot);
    }
  }

  public triggerHorn() {
    if (this.currentVehicle) {
      this.sound.unlock();
      this.sound.playHorn();
    }
  }

  public enterPropertyInterior(propertyId: string) {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
    const owned = this.saveData.ownedProperties.find((p) => p.propertyId === propertyId);
    if (!prop || !owned) return;

    if (this.currentVehicle) this.exitVehicle();
    this.exteriorReturnPos = { x: prop.doorX, y: 0.1, z: prop.doorZ };
    this.insidePropertyId = propertyId;
    this.refreshInteriorScene(propertyId);

    this.playerBody.x = 0;
    this.playerBody.y = -60;
    this.playerBody.z = 3.5;
    this.playerBody.yaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.25;
    this.callbacks.onToast(`Entered ${prop.name} — Press [F] near door or Exit button to leave`, 'info');
    this.emitHudSnapshot();
  }

  private refreshInteriorScene(propertyId: string) {
    if (this.interiorGroup) {
      this.scene.remove(this.interiorGroup);
      this.interiorGroup = null;
    }
    const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
    const owned = this.saveData.ownedProperties.find((p) => p.propertyId === propertyId);
    if (!prop || !owned) return;
    this.interiorGroup = buildPropertyInteriorGroup(prop, owned);
    this.scene.add(this.interiorGroup);
  }

  public exitPropertyInterior() {
    if (!this.insidePropertyId) return;
    if (this.interiorGroup) {
      this.scene.remove(this.interiorGroup);
      this.interiorGroup = null;
    }
    this.insidePropertyId = null;
    this.playerBody.x = this.exteriorReturnPos.x;
    this.playerBody.y = this.exteriorReturnPos.y;
    this.playerBody.z = this.exteriorReturnPos.z;
    this.emitHudSnapshot();
  }

  public respawnAtHospital() {
    if (this.currentVehicle) this.exitVehicle();
    this.insidePropertyId = null;
    if (this.interiorGroup) {
      this.scene.remove(this.interiorGroup);
      this.interiorGroup = null;
    }
    this.playerBody.x = -72;
    this.playerBody.y = 0.1;
    this.playerBody.z = -28;
    this.playerBody.vx = 0;
    this.playerBody.vz = 0;
    this.playerBody.health = 100;
    this.playerBody.stamina = 100;
    this.saveData = { ...this.saveData, health: 100, stamina: 100 };
    this.callbacks.onSaveSync(this.saveData);
    this.setPhase('playing');
    this.callbacks.onToast('Discharged from Metro General Hospital', 'info');
  }

  public setMobileInput(partial: Partial<MobileInputState>) {
    Object.assign(this.mobileInput, partial);
  }

  public manualSave(): boolean {
    this.flushPositionToSave();
    const ok = saveToLocalStorage(this.saveData);
    this.callbacks.onSaveSync(this.saveData);
    return ok;
  }

  private flushPositionToSave() {
    const pos = this.insidePropertyId ? this.exteriorReturnPos : { x: this.playerBody.x, y: this.playerBody.y, z: this.playerBody.z };
    const ownedVeh = this.worldVehicles.find((v) => v.isPlayerOwned);
    const nextVehicles = ownedVeh
      ? this.saveData.ownedVehicles.map((v) =>
          v.specId === ownedVeh.spec.id ? { ...v, fuel: ownedVeh.body.fuel } : v
        )
      : this.saveData.ownedVehicles;
    this.saveData = {
      ...this.saveData,
      playerPos: { ...pos, yaw: this.playerBody.yaw },
      health: Math.round(this.playerBody.health),
      stamina: Math.round(this.playerBody.stamina),
      ownedVehicles: nextVehicles,
    };
  }

  private findNearestVehicle(maxDist: number): WorldVehicleEntity | null {
    let best: WorldVehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.worldVehicles) {
      const d = Math.hypot(v.body.x - this.playerBody.x, v.body.z - this.playerBody.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private enterVehicle(veh: WorldVehicleEntity) {
    this.currentVehicle = veh;
    this.playerRig.root.visible = false;
    this.camDistance = veh.spec.category === 'bike' ? 5.2 : 7.4;
    this.camYaw = veh.body.yaw + Math.PI;
    this.sound.unlock();
    this.callbacks.onToast(`Entered ${veh.spec.name}`, 'info');
    this.emitHudSnapshot();
  }

  private exitVehicle() {
    if (!this.currentVehicle) return;
    const veh = this.currentVehicle;
    const sideX = Math.cos(veh.body.yaw) * (veh.spec.width * 0.8 + 0.8);
    const sideZ = -Math.sin(veh.body.yaw) * (veh.spec.width * 0.8 + 0.8);
    this.playerBody.x = veh.body.x + sideX;
    this.playerBody.z = veh.body.z + sideZ;
    this.playerBody.y = groundHeightAt(this.playerBody.x, this.playerBody.z, veh.body.y);
    this.playerBody.vx = 0;
    this.playerBody.vz = 0;
    this.playerBody.yaw = veh.body.yaw;
    this.playerRig.root.visible = true;
    this.currentVehicle = null;
    this.camDistance = 4.8;
    this.emitHudSnapshot();
  }

  private computeNearbyPrompt(): HudSnapshot['nearbyPrompt'] {
    if (this.insidePropertyId) {
      return { action: 'interact_spot', label: 'Exit Property', key: 'F' };
    }
    if (this.currentVehicle) {
      return { action: 'exit_vehicle', label: `Exit ${this.currentVehicle.spec.name}`, key: 'E' };
    }
    const nearVeh = this.findNearestVehicle(4.4);
    if (nearVeh) {
      return {
        action: 'enter_vehicle',
        label: `Drive ${nearVeh.spec.name}`,
        key: 'E',
        vehicleSpecId: nearVeh.spec.id,
      };
    }
    for (const spot of CITY_DATA.spots) {
      const d = Math.hypot(spot.x - this.playerBody.x, spot.z - this.playerBody.z);
      if (d <= spot.radius) {
        return { action: 'interact_spot', label: spot.label, key: 'F', spot };
      }
    }
    return null;
  }

  private bindEvents() {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (this.phase === 'playing') this.sound.unlock();
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);

      if (this.phase === 'playing') {
        if (e.code === 'KeyE') this.triggerInteractOrVehicle();
        else if (e.code === 'KeyF') {
          if (this.insidePropertyId) this.exitPropertyInterior();
          else if (!this.currentVehicle) {
            const p = this.computeNearbyPrompt();
            if (p?.action === 'interact_spot' && p.spot) this.callbacks.onOpenSpotModal(p.spot);
          }
        } else if (e.code === 'KeyH') this.triggerHorn();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.draggingCam = false;
    };

    const dom = this.renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (this.phase !== 'playing') return;
      this.sound.unlock();
      this.draggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!this.draggingCam || this.phase !== 'playing') return;
      const sens = 0.0055 * this.saveData.settings.cameraSensitivity;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.15, 1.1);
    };
    const onPointerUp = () => {
      this.draggingCam = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (this.phase !== 'playing') return;
      this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.005, 3.2, 13.5);
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    this.cleanupEvents = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }

  private cleanupEvents: () => void = () => {};

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);

    this.stepSimulation(dt, now / 1000);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number, elapsedSec: number) {
    this.cityHandles.oceanUniforms.uTime.value = elapsedSec;

    // Animate interactive spot rings subtly
    this.cityHandles.spotRings.forEach((ring, id) => {
      const s = 1 + Math.sin(elapsedSec * 3 + id.length) * 0.08;
      ring.scale.set(s, 1, s);
    });

    // Update Time of Day & Dynamic Weather
    const nextHours = resolveTimeHours(
      this.saveData.settings.timePreset,
      this.saveData.worldTimeHours,
      this.phase === 'playing' ? dt : dt * 0.3
    );
    this.saveData.worldTimeHours = nextHours;

    if (this.saveData.settings.dynamicWeather && this.phase === 'playing') {
      this.weatherShiftAccum += dt;
      if (this.weatherShiftAccum > 75) {
        this.weatherShiftAccum = 0;
        const cycle: SaveData['settings']['weather'][] = ['sunny', 'cloudy', 'rainy', 'foggy'];
        const curIdx = cycle.indexOf(this.saveData.settings.weather);
        this.saveData = {
          ...this.saveData,
          settings: { ...this.saveData.settings, weather: cycle[(curIdx + 1) % cycle.length] },
        };
      }
    }

    const focusX = this.insidePropertyId ? 0 : this.playerBody.x;
    const focusZ = this.insidePropertyId ? 0 : this.playerBody.z;
    const { lightsOn, rainIntensity } = this.weatherSystem.update(
      dt,
      nextHours,
      this.saveData.settings.weather,
      focusX,
      focusZ,
      this.cityHandles,
      this.scene
    );

    if (this.phase === 'title') {
      // Live World Camera Tour Flyover
      const angle = elapsedSec * 0.075;
      const radius = 112;
      // Lower cinematic skyline orbit: show more street depth and less top-down city.
      this.camera.position.set(
        Math.cos(angle) * radius,
        23 + Math.sin(elapsedSec * 0.18) * 2.2,
        Math.sin(angle) * radius
      );
      this.camera.lookAt(-10, 11, -22);
      this.aiManager.update(dt, 999, 999, 0, lightsOn, this.cityHandles);
      this.sound.updateContinuous(false, 0, 1, 0, true);
      this.justPressed.clear();
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.sound.updateContinuous(false, 0, 1, 0, true);
      this.justPressed.clear();
      return;
    }

    // --- PLAYING PHASE ---
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
      this.justPressed.clear();
      return;
    }

    // Step AI Traffic & Pedestrians
    const activeSpeed = this.currentVehicle
      ? Math.abs(this.currentVehicle.body.speed)
      : Math.hypot(this.playerBody.vx, this.playerBody.vz);
    this.aiManager.update(
      dt,
      this.playerBody.x,
      this.playerBody.z,
      activeSpeed,
      lightsOn,
      this.cityHandles
    );

    if (this.insidePropertyId) {
      // Confined walkable room bounds (-7..7, -6..6)
      const moveX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                    (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
                    this.mobileInput.moveX;
      const moveZ = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                    (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
                    this.mobileInput.moveY;
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const vx = (fwdX * moveZ + rightX * moveX) * 4.5;
      const vz = (fwdZ * moveZ + rightZ * moveX) * 4.5;
      this.playerBody.x = THREE.MathUtils.clamp(this.playerBody.x + vx * dt, -6.8, 6.8);
      this.playerBody.z = THREE.MathUtils.clamp(this.playerBody.z + vz * dt, -5.8, 5.8);
      this.playerBody.y = -60;
      if (Math.hypot(vx, vz) > 0.2) {
        this.playerBody.yaw = Math.atan2(vx, vz);
        this.playerBody.walkCycleDist += Math.hypot(vx, vz) * dt;
      }
      this.playerRig.root.position.set(this.playerBody.x, this.playerBody.y, this.playerBody.z);
      this.playerRig.root.rotation.y = this.playerBody.yaw;
      this.playerRig.animate(this.playerBody.walkCycleDist, Math.hypot(vx, vz), false, true, 1);

      _camTarget.set(this.playerBody.x, this.playerBody.y + 1.4, this.playerBody.z);
      _camDesired.set(
        _camTarget.x + Math.sin(this.camYaw) * 4.2,
        _camTarget.y + 1.4,
        _camTarget.z + Math.cos(this.camYaw) * 4.2
      );
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(_camTarget);
      this.sound.updateContinuous(false, 0, 1, 0, false);
      this.justPressed.clear();
      return;
    }

    if (this.currentVehicle) {
      // Driving simulation
      const veh = this.currentVehicle;
      const throttle =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) || this.mobileInput.throttle;
      const brakeReverse =
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) || this.mobileInput.brake;
      const steer =
        ((this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)) ||
        this.mobileInput.steer;
      const handbrake = this.keys.has('Space') || this.mobileInput.handbrake;

      const { impactSpeed } = stepVehiclePhysics(
        veh.body,
        { throttle, brakeReverse, steer, handbrake },
        veh.spec,
        veh.upgrades,
        dt,
        CITY_DATA.colliders
      );

      // Also check bump against traffic AI vehicles
      for (const t of this.aiManager.traffic) {
        const dx = veh.body.x - t.x;
        const dz = veh.body.z - t.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.8 && d > 0.01) {
          const push = 2.8 - d;
          veh.body.x += (dx / d) * push * 0.6;
          veh.body.z += (dz / d) * push * 0.6;
          if (Math.abs(veh.body.speed) > 7) {
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.5);
            this.sound.playImpact(0.9);
            this.playerBody.health = Math.max(0, this.playerBody.health - 6);
          }
          veh.body.speed *= -0.25;
        }
      }

      if (impactSpeed > 6) {
        this.cameraTrauma = Math.min(1, this.cameraTrauma + Math.min(0.85, impactSpeed / 30));
        this.hitstopTimer = 0.04;
        this.sound.playImpact(impactSpeed / 22);
        const dmg = Math.max(0, (impactSpeed - 12) * 0.9);
        if (dmg > 0) {
          this.playerBody.health = Math.max(0, this.playerBody.health - dmg);
        }
      }

      veh.rig.root.position.set(veh.body.x, veh.body.y, veh.body.z);
      veh.rig.root.rotation.y = veh.body.yaw;
      veh.rig.updateVisuals(
        veh.body.wheelSpin,
        veh.body.steerAngle,
        veh.body.pitch,
        veh.body.roll,
        brakeReverse > 0.1 || handbrake,
        lightsOn
      );

      this.playerBody.x = veh.body.x;
      this.playerBody.y = veh.body.y;
      this.playerBody.z = veh.body.z;
      this.playerBody.yaw = veh.body.yaw;

      // Gently trail behind car heading unless user is actively dragging camera
      if (!this.draggingCam && Math.abs(veh.body.speed) > 2.5) {
        const behindYaw = veh.body.yaw + Math.PI;
        let diff = behindYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * (1 - Math.exp(-2.8 * dt));
      }

      this.sound.updateContinuous(true, Math.abs(veh.body.speed), veh.spec.maxSpeed, rainIntensity, false);

      // Subtle dynamic FOV kick at high speeds
      const targetFov = 62 + Math.min(16, Math.abs(veh.body.speed) * 0.35);
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    } else {
      // On-foot third-person character simulation
      const moveX =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.mobileInput.moveX;
      const moveZ =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        this.mobileInput.moveY;
      const run =
        this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileInput.run;
      const jumpJustPressed = this.justPressed.has('Space') || this.mobileInput.jump;
      const jumpHeld = this.keys.has('Space') || this.mobileInput.jump;
      const crouch = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.mobileInput.crouch;

      const { jumped, landed } = stepPlayerPhysics(
        this.playerBody,
        {
          moveX,
          moveZ,
          run,
          jumpJustPressed,
          jumpHeld,
          crouch,
          cameraYaw: this.camYaw,
        },
        dt,
        CITY_DATA.colliders
      );

      if (jumped) this.sound.playJump();
      if (landed) this.sound.playFootstep(true);

      const speed = Math.hypot(this.playerBody.vx, this.playerBody.vz);
      if (this.playerBody.grounded && speed > 1.2) {
        this.footstepAccum += speed * dt;
        if (this.footstepAccum > 2.3) {
          this.footstepAccum = 0;
          this.sound.playFootstep(run);
        }
      }

      this.playerRig.root.position.set(this.playerBody.x, this.playerBody.y, this.playerBody.z);
      this.playerRig.root.rotation.y = this.playerBody.yaw;
      this.playerRig.animate(
        this.playerBody.walkCycleDist,
        speed,
        this.playerBody.crouching,
        this.playerBody.grounded,
        this.playerBody.squashY
      );

      this.sound.updateContinuous(false, 0, 1, rainIntensity, false);

      if (Math.abs(this.camera.fov - 62) > 0.1) {
        this.camera.fov += (62 - this.camera.fov) * (1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }
    }

    // Health check -> Hospital Respawn GameOver screen
    if (this.playerBody.health <= 0) {
      this.playerBody.health = 0;
      this.sound.playChime(false);
      this.setPhase('gameover');
      this.justPressed.clear();
      return;
    }

    // Third-person camera follow + wall pull-in + decaying trauma shake
    const targetH = this.currentVehicle ? 1.5 : this.playerBody.crouching ? 1.0 : 1.45;
    _camTarget.set(this.playerBody.x, this.playerBody.y + targetH, this.playerBody.z);
    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;
    _camDesired.set(
      _camTarget.x + Math.sin(this.camYaw) * horizDist,
      Math.max(groundHeightAt(_camTarget.x, _camTarget.z, this.playerBody.y) + 0.6, _camTarget.y + vertDist),
      _camTarget.z + Math.cos(this.camYaw) * horizDist
    );

    // Prevent camera from going inside tall buildings
    _rayOrigin.copy(_camTarget);
    _rayDir.copy(_camDesired).sub(_camTarget);
    const desiredLen = _rayDir.length();
    if (desiredLen > 0.1) {
      _rayDir.divideScalar(desiredLen);
      for (const b of CITY_DATA.buildings) {
        if (b.h < 4) continue;
        // Quick midpoint & endpoint check inside building footprint
        const midX = _camTarget.x + _rayDir.x * (desiredLen * 0.7);
        const midZ = _camTarget.z + _rayDir.z * (desiredLen * 0.7);
        if (
          Math.abs(midX - b.x) < b.w / 2 + 0.4 &&
          Math.abs(midZ - b.z) < b.d / 2 + 0.4 &&
          _camDesired.y < b.h
        ) {
          _camDesired.lerp(_camTarget, 0.45);
          break;
        }
      }
    }

    this.camera.position.lerp(_camDesired, 1 - Math.exp(-10 * dt));

    if (this.cameraTrauma > 0.001) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    }
    this.camera.lookAt(_camTarget);

    // Evaluate Active Mission & Waypoint Beacon
    if (this.activeMission) {
      const spd = this.currentVehicle
        ? this.currentVehicle.body.speed
        : Math.hypot(this.playerBody.vx, this.playerBody.vz);
      const res = evaluateMissionProgress(
        this.activeMission,
        this.playerBody.x,
        this.playerBody.z,
        !!this.currentVehicle,
        spd,
        dt
      );
      if (res.status === 'completed') {
        const usedTaxi = this.currentVehicle?.spec.bodyStyle === 'taxi';
        this.saveData = completeMissionReward(this.saveData, res.def, usedTaxi);
        this.activeMission = null;
        this.customWaypoint = null;
        this.cityHandles.missionBeacon.visible = false;
        this.sound.playChime(true);
        this.callbacks.onSaveSync(this.saveData);
        this.callbacks.onToast(`Mission Complete! +$${res.def.reward.toLocaleString()}`, 'success');
      } else if (res.status === 'failed_timeout') {
        this.activeMission = null;
        this.customWaypoint = null;
        this.cityHandles.missionBeacon.visible = false;
        this.sound.playChime(false);
        this.callbacks.onToast(`Mission Timed Out: ${res.def.title}`, 'warn');
      } else if (res.status === 'objective_done' && res.nextState) {
        this.activeMission = res.nextState;
        const nextObj = res.def.objectives[res.nextState.currentObjectiveIndex];
        this.customWaypoint = { x: nextObj.x, z: nextObj.z, label: nextObj.label };
        this.sound.playChime(true);
        this.callbacks.onToast(`Objective Complete! Next: ${nextObj.label}`, 'info');
      } else {
        this.activeMission = res.nextState;
      }
    }

    if (this.customWaypoint) {
      this.cityHandles.missionBeacon.visible = true;
      this.cityHandles.missionBeacon.position.set(
        this.customWaypoint.x,
        groundHeightAt(this.customWaypoint.x, this.customWaypoint.z, 0.2),
        this.customWaypoint.z
      );
      const pulse = 1 + Math.sin(elapsedSec * 4) * 0.12;
      this.cityHandles.missionBeacon.scale.set(pulse, 1, pulse);
    } else {
      this.cityHandles.missionBeacon.visible = false;
    }

    // Periodic Autosave every 25s
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 25) {
      this.autoSaveAccum = 0;
      this.flushPositionToSave();
      saveToLocalStorage(this.saveData);
    }

    // Throttled HUD updates (~10Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.095) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    this.justPressed.clear();
  }

  private emitHudSnapshot() {
    const district = getDistrictAt(this.playerBody.x, this.playerBody.z);
    const activeDef = this.activeMission
      ? MISSION_CATALOG.find((m) => m.id === this.activeMission!.missionId) ?? null
      : null;
    const obj =
      activeDef && this.activeMission
        ? activeDef.objectives[this.activeMission.currentObjectiveIndex]
        : null;

    const snap: HudSnapshot = {
      phase: this.phase,
      money: Math.round(this.saveData.money),
      health: Math.round(this.playerBody.health),
      maxHealth: 100,
      stamina: Math.round(this.playerBody.stamina),
      maxStamina: 100,
      district,
      districtLabel: DISTRICT_LABELS[district],
      weather: this.saveData.settings.weather,
      worldTimeHours: this.saveData.worldTimeHours,
      inVehicle: !!this.currentVehicle,
      vehicleName: this.currentVehicle?.spec.name ?? '',
      speedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.body.speed) * 3.6) : 0,
      fuel: this.currentVehicle ? Math.round(this.currentVehicle.body.fuel) : 0,
      maxFuel: this.currentVehicle ? this.currentVehicle.spec.fuelCapacity : 0,
      crouching: this.playerBody.crouching,
      insidePropertyId: this.insidePropertyId,
      playerX: this.playerBody.x,
      playerZ: this.playerBody.z,
      playerYaw: this.playerBody.yaw,
      nearbyPrompt: this.computeNearbyPrompt(),
      activeMission:
        activeDef && obj && this.activeMission
          ? {
              def: activeDef,
              objectiveIndex: this.activeMission.currentObjectiveIndex,
              objective: obj,
              timeRemainingSec: this.activeMission.timeRemainingSec,
              distanceMeters: Math.round(
                Math.hypot(obj.x - this.playerBody.x, obj.z - this.playerBody.z)
              ),
            }
          : null,
      waypoint: this.customWaypoint,
    };

    this.callbacks.onHudUpdate(snap);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupEvents();
    this.sound.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
