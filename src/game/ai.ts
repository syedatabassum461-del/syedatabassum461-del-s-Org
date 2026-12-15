import * as THREE from 'three';
import { CITY_DATA, groundHeightAt, ROAD_COORDS, TrafficLane } from './cityLayout';
import { CitySceneHandles } from './cityBuilder';
import { VEHICLE_CATALOG } from './data';
import { buildVehicleRig, VehicleRig } from './models';

export interface TrafficAgent {
  lane: TrafficLane;
  posOnAxis: number;
  speed: number;
  targetSpeed: number;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface PedestrianAgent {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  walkDist: number;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  fleeTimer: number;
}

export class CityAIManager {
  traffic: TrafficAgent[] = [];
  pedestrians: PedestrianAgent[] = [];
  group = new THREE.Group();
  signalTimer = 0;
  nsGreen = true;

  constructor(contactShadowTex: THREE.Texture) {
    // Spawn 16 intelligent traffic vehicles across major avenues
    const trafficSpecs = [
      VEHICLE_CATALOG[1], // sedan
      VEHICLE_CATALOG[2], // suv
      VEHICLE_CATALOG[3], // hatch
      VEHICLE_CATALOG[5], // taxi
      VEHICLE_CATALOG[4], // pickup
      VEHICLE_CATALOG[0], // sports
    ];
    const trafficColors = ['#eab308', '#334155', '#2563eb', '#dc2626', '#0f766e', '#f8fafc'];

    const lanes = CITY_DATA.trafficLanes;
    for (let i = 0; i < 16; i++) {
      const lane = lanes[(i * 3) % lanes.length];
      const spec = trafficSpecs[i % trafficSpecs.length];
      const color = spec.bodyStyle === 'taxi' ? '#eab308' : trafficColors[i % trafficColors.length];
      const rig = buildVehicleRig(spec, color, contactShadowTex, false);
      const posOnAxis = -150 + ((i * 47) % 300);

      const agent: TrafficAgent = {
        lane,
        posOnAxis,
        speed: 10,
        targetSpeed: 11 + (i % 4) * 1.8,
        rig,
        x: lane.axis === 'x' ? posOnAxis : lane.coord,
        y: 0,
        z: lane.axis === 'z' ? posOnAxis : lane.coord,
        yaw:
          lane.axis === 'z'
            ? lane.dir === 1
              ? 0
              : Math.PI
            : lane.dir === 1
            ? Math.PI / 2
            : -Math.PI / 2,
      };
      rig.root.position.set(agent.x, 0, agent.z);
      rig.root.rotation.y = agent.yaw;
      this.group.add(rig.root);
      this.traffic.push(agent);
    }

    // Spawn 22 pedestrians along sidewalks & parks
    const shirtPalette = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#e2e8f0'];
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.54, 0.24);
    const headGeo = new THREE.BoxGeometry(0.24, 0.26, 0.24);
    const limbGeo = new THREE.BoxGeometry(0.14, 0.56, 0.14);

    for (let i = 0; i < 22; i++) {
      const root = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({
        color: shirtPalette[i % shirtPalette.length],
        roughness: 0.8,
      });
      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.95;
      torso.castShadow = true;

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.42;

      const leftLeg = new THREE.Mesh(limbGeo, pantsMat);
      leftLeg.position.set(-0.1, 0.35, 0);
      const rightLeg = new THREE.Mesh(limbGeo, pantsMat);
      rightLeg.position.set(0.1, 0.35, 0);

      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.position.set(-0.29, 0.95, 0);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.position.set(0.29, 0.95, 0);

      root.add(torso, head, leftLeg, rightLeg, leftArm, rightArm);

      const rc = ROAD_COORDS[1 + (i % 5)];
      const alongX = i % 2 === 0;
      const sideOffset = (i % 4 < 2 ? 1 : -1) * 9.2;
      const startPos = -140 + ((i * 31) % 280);
      const x = alongX ? startPos : rc + sideOffset;
      const z = alongX ? rc + sideOffset : startPos;

      root.position.set(x, 0.1, z);
      this.group.add(root);

      this.pedestrians.push({
        x,
        z,
        dirX: alongX ? (i % 3 === 0 ? -1 : 1) : 0,
        dirZ: alongX ? 0 : i % 3 === 0 ? -1 : 1,
        speed: 1.5 + (i % 3) * 0.35,
        walkDist: i * 1.7,
        root,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        fleeTimer: 0,
      });
    }
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    lightsOn: boolean,
    cityHandles: CitySceneHandles
  ) {
    const clampedDt = Math.min(dt, 0.05);

    // Cycle traffic lights every 9 seconds
    this.signalTimer += clampedDt;
    if (this.signalTimer >= 9) {
      this.signalTimer = 0;
      this.nsGreen = !this.nsGreen;
      for (const sig of cityHandles.trafficSignals) {
        sig.nsGreen.emissiveIntensity = this.nsGreen ? 1.8 : 0;
        sig.nsRed.emissiveIntensity = this.nsGreen ? 0 : 1.8;
        sig.ewGreen.emissiveIntensity = this.nsGreen ? 0 : 1.8;
        sig.ewRed.emissiveIntensity = this.nsGreen ? 1.8 : 0;
      }
    }

    // Update Traffic AI
    for (let i = 0; i < this.traffic.length; i++) {
      const a = this.traffic[i];
      let desired = a.targetSpeed;

      // 1. Check red lights near controlled intersections (-60, 0, 60)
      const isNS = a.lane.axis === 'z';
      const myGreen = isNS ? this.nsGreen : !this.nsGreen;
      if (!myGreen) {
        for (const ic of [-60, 0, 60]) {
          const distToLine = (ic - 10 * a.lane.dir - a.posOnAxis) * a.lane.dir;
          if (distToLine > 0 && distToLine < 14) {
            desired = 0;
            break;
          }
        }
      }

      // 2. Check distance to player or other traffic ahead in same lane
      const dxP = playerX - a.x;
      const dzP = playerZ - a.z;
      const distSqP = dxP * dxP + dzP * dzP;
      if (distSqP < 14 * 14) {
        const fwdDot =
          a.lane.axis === 'z' ? dzP * a.lane.dir : dxP * a.lane.dir;
        const sideDist = a.lane.axis === 'z' ? Math.abs(dxP) : Math.abs(dzP);
        if (fwdDot > 0 && fwdDot < 13 && sideDist < 3.4) {
          desired = 0;
        }
      }

      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const other = this.traffic[j];
        if (other.lane.id !== a.lane.id) continue;
        const gap = (other.posOnAxis - a.posOnAxis) * a.lane.dir;
        if (gap > 0 && gap < 14) {
          desired = Math.min(desired, Math.max(0, (gap - 6) * 1.5));
        }
      }

      // Smooth accel/brake
      a.speed += (desired - a.speed) * (1 - Math.exp(-4.5 * clampedDt));
      a.posOnAxis += a.speed * a.lane.dir * clampedDt;

      // Loop at road ends or turn onto perpendicular lane at intersections
      if (a.posOnAxis > a.lane.max) a.posOnAxis = a.lane.min;
      if (a.posOnAxis < a.lane.min) a.posOnAxis = a.lane.max;

      a.x = a.lane.axis === 'x' ? a.posOnAxis : a.lane.coord;
      a.z = a.lane.axis === 'z' ? a.posOnAxis : a.lane.coord;
      a.y = groundHeightAt(a.x, a.z, a.y);

      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.updateVisuals(
        a.posOnAxis * 0.4,
        0,
        0,
        0,
        desired < 0.5 && a.speed > 0.4,
        lightsOn
      );
    }

    // Update Pedestrians
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      const dx = p.x - playerX;
      const dz = p.z - playerZ;
      const dist = Math.hypot(dx, dz);

      if (dist < 6.5 && Math.abs(playerSpeed) > 6) {
        p.fleeTimer = 1.4;
        if (dist > 0.1) {
          p.dirX = dx / dist;
          p.dirZ = dz / dist;
        }
      } else if (p.fleeTimer > 0) {
        p.fleeTimer -= clampedDt;
      }

      const spd = p.fleeTimer > 0 ? p.speed * 2.4 : p.speed;
      p.x += p.dirX * spd * clampedDt;
      p.z += p.dirZ * spd * clampedDt;

      // Reverse neatly at block/world boundaries
      if (p.x > 175 || p.x < -175) {
        p.dirX = -p.dirX;
        p.x = Math.max(-175, Math.min(175, p.x));
      }
      if (p.z > 175 || p.z < -175) {
        p.dirZ = -p.dirZ;
        p.z = Math.max(-175, Math.min(175, p.z));
      }

      p.walkDist += spd * clampedDt;
      const y = groundHeightAt(p.x, p.z, 0.2);
      p.root.position.set(p.x, y, p.z);
      p.root.rotation.y = Math.atan2(p.dirX, p.dirZ);

      const swing = Math.sin(p.walkDist * 3.2) * 0.6;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.7;
      p.rightArm.rotation.x = swing * 0.7;
    }
  }
}
