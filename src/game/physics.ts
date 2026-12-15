import { AABBCollider, groundHeightAt, WORLD_MAX, WORLD_MIN } from './cityLayout';
import { VehicleSpec, VehicleUpgrades } from './types';

export interface PlayerBodyState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  crouching: boolean;
  stamina: number;
  health: number;
  walkCycleDist: number;
  squashY: number;
}

export interface PlayerInputState {
  moveX: number; // -1..1 (strafe / right)
  moveZ: number; // -1..1 (forward = +1)
  run: boolean;
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  crouch: boolean;
  cameraYaw: number;
}

export interface VehicleBodyState {
  specId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number; // signed forward speed m/s
  steerAngle: number; // radians
  fuel: number;
  pitch: number; // nose dive/squat
  roll: number; // body lean in corners
  wheelSpin: number;
}

export interface VehicleInputState {
  throttle: number; // 0..1
  brakeReverse: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
}

/**
 * Resolves a circle (x, z, radius) against all AABB colliders and world bounds.
 * Returns pushed position and whether a collision occurred + impact speed scalar.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  entityY: number,
  colliders: AABBCollider[]
): { x: number; z: number; hit: boolean; normalX: number; normalZ: number } {
  let outX = Math.max(WORLD_MIN + radius, Math.min(WORLD_MAX - radius, x));
  let outZ = Math.max(WORLD_MIN + radius, Math.min(220 - radius, z)); // Prevent walking deep into ocean
  let hit = outX !== x || outZ !== z;
  let normalX = 0;
  let normalZ = 0;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (entityY > c.height + 0.2) continue;

    const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        outX += nx * push;
        outZ += nz * push;
        normalX = nx;
        normalZ = nz;
      } else {
        // Inside AABB: push out along shallowest axis
        const penLeft = Math.abs(outX - c.minX);
        const penRight = Math.abs(c.maxX - outX);
        const penTop = Math.abs(outZ - c.minZ);
        const penBot = Math.abs(c.maxZ - outZ);
        const minPen = Math.min(penLeft, penRight, penTop, penBot);
        if (minPen === penLeft) {
          outX = c.minX - radius;
          normalX = -1;
        } else if (minPen === penRight) {
          outX = c.maxX + radius;
          normalX = 1;
        } else if (minPen === penTop) {
          outZ = c.minZ - radius;
          normalZ = -1;
        } else {
          outZ = c.maxZ + radius;
          normalZ = 1;
        }
      }
    }
  }

  return { x: outX, z: outZ, hit, normalX, normalZ };
}

export function stepPlayerPhysics(
  state: PlayerBodyState,
  input: PlayerInputState,
  dt: number,
  colliders: AABBCollider[]
): { landed: boolean; jumped: boolean } {
  const clampedDt = Math.min(dt, 0.05);
  let jumped = false;
  let landed = false;

  // Coyote time & jump buffer
  if (state.grounded) {
    state.coyoteTimer = 0.1;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - clampedDt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = 0.12;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - clampedDt);
  }

  state.crouching = input.crouch && state.grounded;

  // Stamina & movement speed
  const hasInput = Math.abs(input.moveX) > 0.05 || Math.abs(input.moveZ) > 0.05;
  const canRun = input.run && hasInput && !state.crouching && state.stamina > 2;
  if (canRun) {
    state.stamina = Math.max(0, state.stamina - 22 * clampedDt);
  } else {
    state.stamina = Math.min(100, state.stamina + 16 * clampedDt);
  }

  const targetSpeed = state.crouching ? 2.6 : canRun ? 9.4 : 5.0;

  // Camera-relative movement direction
  // Camera looks from (sin(cameraYaw), cos(cameraYaw)) toward player, so forward is (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(input.cameraYaw);
  const fwdZ = -Math.cos(input.cameraYaw);
  const rightX = Math.cos(input.cameraYaw);
  const rightZ = -Math.sin(input.cameraYaw);

  let wishX = fwdX * input.moveZ + rightX * input.moveX;
  let wishZ = fwdZ * input.moveZ + rightZ * input.moveX;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const accel = state.grounded ? 14 : 6;
  const targetVx = wishX * targetSpeed;
  const targetVz = wishZ * targetSpeed;
  const blend = 1 - Math.exp(-accel * clampedDt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  // Smoothly face movement direction
  const horizSpeed = Math.hypot(state.vx, state.vz);
  if (horizSpeed > 0.35) {
    const desiredYaw = Math.atan2(state.vx, state.vz);
    let diff = desiredYaw - state.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.yaw += diff * (1 - Math.exp(-12 * clampedDt));
  }

  // Jump execution
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0 && !state.crouching) {
    state.vy = 8.4;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.squashY = 1.18;
    jumped = true;
  }

  // Variable jump height when releasing early
  if (!input.jumpHeld && state.vy > 2.5) {
    state.vy *= 0.85;
  }

  // Gravity
  state.vy -= 22 * clampedDt;

  // Integrate XZ + collisions
  const nextX = state.x + state.vx * clampedDt;
  const nextZ = state.z + state.vz * clampedDt;
  const col = resolveCircleCollisions(nextX, nextZ, 0.48, state.y, colliders);
  state.x = col.x;
  state.z = col.z;
  if (col.hit) {
    // Slide along wall by removing velocity into normal
    const dot = state.vx * col.normalX + state.vz * col.normalZ;
    if (dot < 0) {
      state.vx -= dot * col.normalX;
      state.vz -= dot * col.normalZ;
    }
  }

  // Integrate Y against groundHeightAt
  state.y += state.vy * clampedDt;
  const groundY = groundHeightAt(state.x, state.z, state.y);
  if (state.y <= groundY) {
    if (!state.grounded && state.vy < -3.5) {
      landed = true;
      state.squashY = 0.78;
    }
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
  } else {
    state.grounded = false;
  }

  // Walk cycle distance
  if (state.grounded) {
    state.walkCycleDist += horizSpeed * clampedDt;
  }
  // Recover squash/stretch
  state.squashY += (1 - state.squashY) * (1 - Math.exp(-12 * clampedDt));

  return { landed, jumped };
}

export function stepVehiclePhysics(
  state: VehicleBodyState,
  input: VehicleInputState,
  spec: VehicleSpec,
  upgrades: VehicleUpgrades,
  dt: number,
  colliders: AABBCollider[]
): { impactSpeed: number; outOfFuel: boolean } {
  const clampedDt = Math.min(dt, 0.05);

  const engineMult = 1 + (upgrades.engineLevel - 1) * 0.14 + upgrades.turboLevel * 0.1;
  const handlingMult = 1 + (upgrades.handlingLevel - 1) * 0.15;

  const effectiveMaxSpeed = spec.maxSpeed * engineMult;
  const effectiveAccel = spec.acceleration * engineMult;
  const effectiveHandling = spec.handling * handlingMult;

  const hasFuel = state.fuel > 0.01;
  let accelInput = 0;

  if (hasFuel && input.throttle > 0) {
    accelInput += input.throttle * effectiveAccel;
    // Drain fuel proportionally to throttle
    state.fuel = Math.max(0, state.fuel - spec.fuelBurnRate * input.throttle * clampedDt);
  } else if (!hasFuel && input.throttle > 0) {
    // Limp crawl when out of fuel
    accelInput += input.throttle * 2.5;
  }

  if (input.brakeReverse > 0) {
    if (state.speed > 1.0) {
      accelInput -= input.brakeReverse * spec.braking;
    } else {
      // Reverse gear
      accelInput -= input.brakeReverse * effectiveAccel * 0.55;
    }
  }

  if (input.handbrake) {
    const drag = Math.sign(state.speed) * Math.min(Math.abs(state.speed) * 6, spec.braking * 1.15);
    state.speed -= drag * clampedDt;
  }

  // Rolling resistance + aerodynamic drag
  const rollingDrag = 0.65 * state.speed + 0.004 * state.speed * Math.abs(state.speed);
  state.speed += (accelInput - rollingDrag) * clampedDt;

  // Clamp max forward & reverse speeds
  const maxReverse = -effectiveMaxSpeed * 0.35;
  state.speed = Math.max(maxReverse, Math.min(effectiveMaxSpeed, state.speed));
  if (Math.abs(state.speed) < 0.08 && input.throttle === 0 && input.brakeReverse === 0) {
    state.speed = 0;
  }

  // Smooth front wheel angle
  const targetSteer = input.steer * 0.65;
  state.steerAngle += (targetSteer - state.steerAngle) * (1 - Math.exp(-11 * clampedDt));

  // Turning rate scales smoothly with speed (zero when stationary)
  const speedRatio = Math.min(1, Math.abs(state.speed) / 8);
  const reverseSign = state.speed >= -0.05 ? 1 : -1;
  const handbrakeTurnBoost = input.handbrake ? 1.35 : 1.0;
  const yawRate = state.steerAngle * effectiveHandling * speedRatio * reverseSign * handbrakeTurnBoost;
  state.yaw += yawRate * clampedDt;

  // Integrate position along heading (+Z local forward is (sin(yaw), cos(yaw)))
  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  const nextX = state.x + fwdX * state.speed * clampedDt;
  const nextZ = state.z + fwdZ * state.speed * clampedDt;

  const collisionRadius = spec.width * 0.62;
  const col = resolveCircleCollisions(nextX, nextZ, collisionRadius, state.y, colliders);
  state.x = col.x;
  state.z = col.z;

  let impactSpeed = 0;
  if (col.hit) {
    const impact = Math.abs(state.speed);
    if (impact > 4) {
      impactSpeed = impact;
    }
    state.speed = -state.speed * 0.28;
  }

  // Follow ground elevation (ramps, bridge deck, beach)
  const targetGroundY = groundHeightAt(state.x, state.z, state.y);
  state.y += (targetGroundY - state.y) * (1 - Math.exp(-18 * clampedDt));

  // Suspension pitch/roll juice
  const targetPitch = -accelInput * 0.0025;
  const targetRoll =
    spec.category === 'bike'
      ? -state.steerAngle * speedRatio * 0.55 // Motorcycles lean into the turn!
      : state.steerAngle * speedRatio * Math.min(1, Math.abs(state.speed) / 25) * 0.12; // Cars roll outward
  state.pitch += (targetPitch - state.pitch) * (1 - Math.exp(-10 * clampedDt));
  state.roll += (targetRoll - state.roll) * (1 - Math.exp(-10 * clampedDt));

  state.wheelSpin += (state.speed / 0.35) * clampedDt;

  return { impactSpeed, outOfFuel: !hasFuel };
}
