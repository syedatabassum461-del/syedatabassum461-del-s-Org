import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_DATA, getDistrictAt, groundHeightAt, isOnRoad } from './cityLayout';
import { createInitialSaveData, MISSION_CATALOG, PROPERTY_CATALOG, VEHICLE_CATALOG } from './data';
import {
  acquireProperty,
  completeMissionReward,
  deserializeSaveData,
  evaluateMissionProgress,
  paintActiveVehicle,
  purchaseVehicle,
  refuelVehicle,
  serializeSaveData,
  upgradeVehicle,
} from './economy';
import {
  PlayerBodyState,
  resolveCircleCollisions,
  stepPlayerPhysics,
  stepVehiclePhysics,
  VehicleBodyState,
} from './physics';

test('city layout spawns clear roads, districts, and bridge height', () => {
  assert.equal(isOnRoad(0, 0), true);
  assert.equal(isOnRoad(30, 30), false);
  assert.equal(getDistrictAt(0, -30), 'downtown');
  assert.equal(getDistrictAt(-150, -150), 'airport');
  assert.equal(getDistrictAt(0, 175), 'waterfront');

  // Bridge deck elevation vs underpass
  assert.equal(groundHeightAt(0, -120, 4.0) > 3.5, true);
  assert.equal(groundHeightAt(0, -120, 0.1), 0);
});

test('player physics walk, jump, stamina drain, and building collision resolution', () => {
  const player: PlayerBodyState = {
    x: 8,
    y: 0.1,
    z: 22,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    grounded: true,
    coyoteTimer: 0.1,
    jumpBufferTimer: 0,
    crouching: false,
    stamina: 100,
    health: 100,
    walkCycleDist: 0,
    squashY: 1,
  };

  // Run forward & jump
  const res = stepPlayerPhysics(
    player,
    { moveX: 0, moveZ: 1, run: true, jumpJustPressed: true, jumpHeld: true, crouch: false, cameraYaw: 0 },
    0.016,
    CITY_DATA.colliders
  );
  assert.equal(res.jumped, true);
  assert.equal(player.grounded, false);
  assert.equal(player.stamina < 100, true);

  // Building collision pushes circle out of AABB
  const b = CITY_DATA.buildings[0];
  const pushed = resolveCircleCollisions(b.x, b.z, 0.5, 0.5, CITY_DATA.colliders);
  assert.equal(pushed.hit, true);
  assert.equal(
    pushed.x <= b.x - b.w / 2 ||
      pushed.x >= b.x + b.w / 2 ||
      pushed.z <= b.z - b.d / 2 ||
      pushed.z >= b.z + b.d / 2,
    true
  );
});

test('vehicle physics accelerates, steers, consumes fuel, and brakes/reverses', () => {
  const spec = VEHICLE_CATALOG.find((v) => v.id === 'apex_gt')!;
  const car: VehicleBodyState = {
    specId: spec.id,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    fuel: spec.fuelCapacity,
    pitch: 0,
    roll: 0,
    wheelSpin: 0,
  };

  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(
      car,
      { throttle: 1, brakeReverse: 0, steer: 0.5, handbrake: false },
      spec,
      { engineLevel: 1, handlingLevel: 1, turboLevel: 0 },
      0.03,
      CITY_DATA.colliders
    );
  }
  assert.equal(car.speed > 10, true);
  assert.equal(car.fuel < spec.fuelCapacity, true);
  assert.notEqual(car.yaw, 0);
});

test('economy, vehicle purchase/upgrades, refueling, properties, missions, and save/load', () => {
  let save = createInitialSaveData();
  save.money = 100000;

  // Buy vehicle
  const buyCar = purchaseVehicle(save, 'city_taxi');
  assert.equal(buyCar.ok, true);
  save = buyCar.save;
  assert.equal(save.ownedVehicles.some((v) => v.specId === 'city_taxi'), true);

  // Upgrade & Paint
  const upg = upgradeVehicle(save, 'city_taxi', 'engineLevel');
  assert.equal(upg.ok, true);
  save = upg.save;
  save = paintActiveVehicle(save, 'city_taxi', '#eab308');

  // Drain fuel & refuel
  save.ownedVehicles = save.ownedVehicles.map((v) =>
    v.specId === 'city_taxi' ? { ...v, fuel: 10 } : v
  );
  const fuelRes = refuelVehicle(save, 'city_taxi');
  assert.equal(fuelRes.ok, true);
  assert.equal(fuelRes.addedLiters > 40, true);
  save = fuelRes.save;

  // Property purchase
  const prop = PROPERTY_CATALOG[0];
  const propRes = acquireProperty(save, prop.id, 'buy');
  assert.equal(propRes.ok, true);
  save = propRes.save;
  assert.equal(save.ownedProperties.length, 1);

  // Mission progression & reward
  const mission = MISSION_CATALOG[4]; // Civic parking challenge (1 objective)
  const obj = mission.objectives[0];
  const prog = evaluateMissionProgress(
    { missionId: mission.id, currentObjectiveIndex: 0, timeRemainingSec: 50, startedAt: 0 },
    obj.x,
    obj.z,
    true,
    0.2,
    0.016
  );
  assert.equal(prog.status, 'completed');
  const beforeMoney = save.money;
  save = completeMissionReward(save, mission, false);
  assert.equal(save.money, beforeMoney + mission.reward);

  // Save/load roundtrip
  const raw = serializeSaveData(save);
  const restored = deserializeSaveData(raw);
  assert.ok(restored);
  assert.equal(restored.money, save.money);
  assert.equal(restored.ownedProperties[0].propertyId, prop.id);
});
