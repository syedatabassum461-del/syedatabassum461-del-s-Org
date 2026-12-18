import * as THREE from 'three';
import {
  OwnedPropertyState,
  PlayerCustomization,
  PropertyDef,
  VehicleSpec,
} from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  updateAppearance: (c: PlayerCustomization) => void;
  animate: (walkDist: number, speed: number, crouching: boolean, grounded: boolean, squashY: number) => void;
}

export interface VehicleRig {
  root: THREE.Group;
  chassis: THREE.Group;
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  frontWheels: THREE.Group[];
  allWheels: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  headlightSpot: THREE.SpotLight | null;
  updateVisuals: (
    wheelSpin: number,
    steerAngle: number,
    pitch: number,
    roll: number,
    braking: boolean,
    lightsOn: boolean
  ) => void;
}

function makeContactShadow(tex: THREE.Texture, radiusX: number, radiusZ: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

export function buildPlayerRig(
  initial: PlayerCustomization,
  contactShadowTex: THREE.Texture
): PlayerRig {
  const root = new THREE.Group();
  const shadow = makeContactShadow(contactShadowTex, 0.52, 0.52);
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: initial.skinColor, roughness: 0.72, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: initial.shirtColor, roughness: 0.78, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: initial.pantsColor, roughness: 0.85, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: initial.hairColor, roughness: 0.65, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: initial.accentColor, roughness: 0.45, metalness: 0.25 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 });

  // Torso (primary silhouette)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 1.05;
  bodyPivot.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.28, 6, 16), shirtMat);
  torsoMesh.scale.set(1.18, 1.0, 0.78);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Jacket lapel / Hoodie pocket / Belt accent (secondary detail)
  const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.28), accentMat);
  beltMesh.position.y = -0.25;
  torsoGroup.add(beltMesh);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.13), accentMat);
  backpack.position.set(0, 0.02, -0.17);
  backpack.castShadow = true;
  torsoGroup.add(backpack);

  // Head + Neck + Eyes + Hair variants
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0);
  torsoGroup.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 10), skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), skinMat);
  cranium.scale.set(0.92, 1.08, 0.94);
  cranium.position.y = 0.15;
  cranium.castShadow = true;
  head.add(cranium);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eyeMat);
  eyeL.position.set(-0.06, 0.17, 0.145);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;
  head.add(eyeL, eyeR);

  // Hair variations
  const hairShort = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), hairMat);
  hairShort.position.set(0, 0.31, -0.01);

  const hairSlick = new THREE.Group();
  const slickTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.33), hairMat);
  slickTop.position.set(0, 0.31, -0.03);
  hairSlick.add(slickTop);

  const hairBob = new THREE.Group();
  const bobCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.31), hairMat);
  bobCap.position.set(0, 0.22, -0.03);
  hairBob.add(bobCap);

  const hairMohawk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.3), hairMat);
  hairMohawk.position.set(0, 0.35, -0.01);

  const hairCap = new THREE.Group();
  const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), accentMat);
  capDome.position.set(0, 0.3, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.16), accentMat);
  capBrim.position.set(0, 0.26, 0.18);
  hairCap.add(capDome, capBrim);

  head.add(hairShort, hairSlick, hairBob, hairMohawk, hairCap);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 0.22, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.15), shirtMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), skinMat);
    forearm.position.y = -0.36;
    forearm.castShadow = true;
    arm.add(sleeve, forearm);
    torsoGroup.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, 0.77, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.2), pantsMat);
    thigh.position.y = -0.32;
    thigh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.27), shoeMat);
    shoe.position.set(0, -0.7, 0.03);
    shoe.castShadow = true;
    leg.add(thigh, shoe);
    bodyPivot.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const updateAppearance = (c: PlayerCustomization) => {
    skinMat.color.set(c.skinColor);
    shirtMat.color.set(c.shirtColor);
    pantsMat.color.set(c.pantsColor);
    hairMat.color.set(c.hairColor);
    accentMat.color.set(c.accentColor);

    hairShort.visible = c.hair === 'short';
    hairSlick.visible = c.hair === 'slick';
    hairBob.visible = c.hair === 'bob';
    hairMohawk.visible = c.hair === 'mohawk';
    hairCap.visible = c.hair === 'cap';

    // Keep older saved games compatible while applying the selected character silhouette.
    const gender = c.gender ?? 'male';
    // Outfit proportions / accessories
    backpack.visible = c.outfit === 'casual' || c.outfit === 'streetwear';
    torsoMesh.scale.set(
      (gender === 'female' ? 1.12 : 1.18) * (c.outfit === 'jacket' || c.outfit === 'business' ? 1.04 : 1),
      1,
      c.outfit === 'jacket' ? 0.84 : 0.78
    );
    shirtMat.roughness = c.outfit === 'jacket' ? 0.35 : c.outfit === 'business' ? 0.65 : 0.8;
  };

  updateAppearance(initial);

  const animate = (
    walkDist: number,
    speed: number,
    crouching: boolean,
    grounded: boolean,
    squashY: number
  ) => {
    const moveFactor = Math.min(1, speed / 5.5);
    const swing = Math.sin(walkDist * 3.0) * 0.75 * moveFactor;

    if (!grounded) {
      leftLeg.rotation.x = 0.45;
      rightLeg.rotation.x = -0.35;
      leftArm.rotation.x = -0.7;
      rightArm.rotation.x = 0.5;
    } else {
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
    }

    const crouchScaleY = crouching ? 0.72 : 1.0;
    const invXZ = 1 / Math.sqrt(Math.max(0.6, squashY));
    bodyPivot.scale.set(invXZ, squashY * crouchScaleY, invXZ);
    torsoGroup.rotation.x = crouching ? 0.28 : moveFactor * 0.08;
    torsoGroup.position.y = 1.05 + (grounded ? Math.abs(Math.cos(walkDist * 3.0)) * 0.04 * moveFactor : 0);
  };

  return { root, bodyPivot, head, leftArm, rightArm, leftLeg, rightLeg, updateAppearance, animate };
}

function makeWheel(radius: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 12), rimMat);
  rim.rotation.z = Math.PI / 2;

  const hub = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 0.9, radius * 0.18), rimMat);
  g.add(tire, rim, hub);
  return g;
}

export function buildVehicleRig(
  spec: VehicleSpec,
  color: string,
  contactShadowTex: THREE.Texture,
  enableSpotLight: boolean
): VehicleRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(contactShadowTex, spec.width * 0.65, spec.length * 0.58));

  const chassis = new THREE.Group();
  root.add(chassis);

  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f172a',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.92 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fef08a',
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });

  const frontWheels: THREE.Group[] = [];
  const allWheels: THREE.Group[] = [];

  if (spec.category === 'car') {
    const w = spec.width;
    const l = spec.length;
    const wheelR = spec.bodyStyle === 'suv' || spec.bodyStyle === 'pickup' ? 0.42 : 0.35;
    const wheelW = 0.26;
    const lowerH = spec.bodyStyle === 'sports' ? 0.44 : spec.bodyStyle === 'suv' || spec.bodyStyle === 'pickup' ? 0.58 : 0.48;
    const baseY = wheelR + lowerH * 0.35;

    // 1. Primary Lower Hull
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, l), bodyPaintMat);
    lowerBody.position.y = baseY;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    chassis.add(lowerBody);

    // 2. Front & Rear Bumpers + Grille
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.18, 0.22), trimMat);
    frontBumper.position.set(0, baseY - lowerH * 0.35, l / 2 + 0.02);
    const rearBumper = frontBumper.clone();
    rearBumper.position.z = -l / 2 - 0.02;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.2, 0.06), chromeMat);
    grille.position.set(0, baseY - 0.04, l / 2 + 0.01);
    chassis.add(frontBumper, rearBumper, grille);

    // 3. Cabin / Canopy based on bodyStyle
    const cabinW = w * 0.86;
    const cabinH = spec.height - lowerH - wheelR * 0.4;
    if (spec.bodyStyle === 'pickup') {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, l * 0.42), bodyPaintMat);
      cab.position.set(0, baseY + lowerH / 2 + cabinH / 2 - 0.03, l * 0.12);
      cab.castShadow = true;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.18, l * 0.36), trimMat);
      bed.position.set(0, baseY + lowerH / 2 - 0.04, -l * 0.28);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(cabinW + 0.02, cabinH * 0.65, l * 0.38), glassMat);
      glass.position.copy(cab.position);
      chassis.add(cab, bed, glass);
    } else {
      const cabinL =
        spec.bodyStyle === 'suv' || spec.bodyStyle === 'hatchback' ? l * 0.58 : l * 0.48;
      const cabinZ = spec.bodyStyle === 'hatchback' || spec.bodyStyle === 'suv' ? -l * 0.08 : -l * 0.04;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), bodyPaintMat);
      cabin.position.set(0, baseY + lowerH / 2 + cabinH / 2 - 0.04, cabinZ);
      cabin.castShadow = true;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(cabinW + 0.02, cabinH * 0.68, cabinL * 0.88), glassMat);
      glass.position.copy(cabin.position);
      chassis.add(cabin, glass);
    }

    // 4. Style-specific accent details (Spoiler, Taxi Medallion, Exhausts)
    if (spec.bodyStyle === 'sports') {
      const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.06, 0.26), trimMat);
      spoilerWing.position.set(0, baseY + lowerH / 2 + 0.22, -l / 2 + 0.22);
      const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.14), trimMat);
      strutL.position.set(-w * 0.28, baseY + lowerH / 2 + 0.11, -l / 2 + 0.22);
      const strutR = strutL.clone();
      strutR.position.x = w * 0.28;
      chassis.add(spoilerWing, strutL, strutR);

      // Low, angular supercar styling: hood, side intakes, skirts and rear diffuser.
      const carbonMat = new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.42, metalness: 0.48 });
      const darkGlassMat = new THREE.MeshPhysicalMaterial({ color: '#07111f', roughness: 0.12, metalness: 0.18, clearcoat: 1 });
      const accentRedMat = new THREE.MeshStandardMaterial({ color: '#ff263d', emissive: '#7f1020', emissiveIntensity: 0.18, roughness: 0.24, metalness: 0.55 });
      const hood = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.09, l * 0.27), bodyPaintMat);
      hood.position.set(0, baseY + lowerH * 0.43, l * 0.34);
      hood.rotation.x = -0.035;
      hood.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.08, l * 0.24), bodyPaintMat);
      roof.position.set(0, baseY + lowerH + cabinH * 0.84, -l * 0.035);
      roof.rotation.x = -0.08;
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.035, l * 0.2), darkGlassMat);
      windshield.position.set(0, baseY + lowerH + cabinH * 0.53, l * 0.075);
      windshield.rotation.x = -0.42;
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.035, l * 0.16), darkGlassMat);
      rearGlass.position.set(0, baseY + lowerH + cabinH * 0.56, -l * 0.19);
      rearGlass.rotation.x = 0.38;
      chassis.add(hood, roof, windshield, rearGlass);

      for (const side of [-1, 1]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, l * 0.58), carbonMat);
        skirt.position.set(side * (w * 0.48), wheelR * 0.86, 0);
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, l * 0.16), carbonMat);
        intake.position.set(side * (w * 0.49), baseY + 0.02, -l * 0.12);
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.2), bodyPaintMat);
        mirror.position.set(side * (w * 0.49), baseY + lowerH + 0.12, l * 0.13);
        chassis.add(skirt, intake, mirror);
      }

      const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.12, 0.22), carbonMat);
      rearDiffuser.position.set(0, baseY - 0.13, -l * 0.49);
      const rearVent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.055, 0.12), carbonMat);
      rearVent.position.set(0, baseY + lowerH * 0.52, -l * 0.43);
      const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.075, 0.035), accentRedMat);
      rearLightBar.position.set(0, baseY + 0.14, -l * 0.505);
      chassis.add(rearDiffuser, rearVent, rearLightBar);
      for (const side of [-1, 1]) {
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), chromeMat);
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(side * w * 0.25, baseY - 0.06, -l * 0.51);
        chassis.add(exhaust);
      }
    } else if (spec.bodyStyle === 'taxi') {
      const signMat = new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#facc15',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      });
      const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.28), signMat);
      taxiSign.position.set(0, baseY + lowerH / 2 + cabinH + 0.06, 0.05);
      chassis.add(taxiSign);
    }

    // 5. Headlights & Taillights
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headlightMat);
    hlL.position.set(-w * 0.34, baseY + 0.04, l / 2 + 0.01);
    const hlR = hlL.clone();
    hlR.position.x = w * 0.34;
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), taillightMat);
    tlL.position.set(-w * 0.34, baseY + 0.06, -l / 2 - 0.01);
    const tlR = tlL.clone();
    tlR.position.x = w * 0.34;
    chassis.add(hlL, hlR, tlL, tlR);

    // 6. Four Wheels
    const wheelOffsets: [number, number, boolean][] = [
      [-w / 2 + 0.06, l * 0.32, true],
      [w / 2 - 0.06, l * 0.32, true],
      [-w / 2 + 0.06, -l * 0.32, false],
      [w / 2 - 0.06, -l * 0.32, false],
    ];
    for (const [wx, wz, isFront] of wheelOffsets) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wheelR, wz);
      const wheel = makeWheel(wheelR, wheelW);
      steerPivot.add(wheel);
      root.add(steerPivot);
      allWheels.push(wheel);
      if (isFront) frontWheels.push(steerPivot);
    }
  } else {
    // Motorcycles & Scooters (5-8 distinct parts)
    const wheelR = spec.bodyStyle === 'scooter' ? 0.24 : 0.31;
    const wheelW = 0.14;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, spec.length * 0.56), trimMat);
    frame.position.set(0, wheelR + 0.16, 0);
    frame.castShadow = true;
    chassis.add(frame);

    const tank = new THREE.Mesh(
      new THREE.BoxGeometry(spec.bodyStyle === 'scooter' ? 0.36 : 0.34, 0.26, spec.length * 0.32),
      bodyPaintMat
    );
    tank.position.set(0, wheelR + 0.36, spec.length * 0.12);
    tank.castShadow = true;
    chassis.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.58), trimMat);
    seat.position.set(0, wheelR + 0.36, -spec.length * 0.15);
    chassis.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 10), chromeMat);
    fork.position.set(0, wheelR + 0.32, spec.length * 0.32);
    fork.rotation.x = -0.35;
    chassis.add(fork);

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.06), chromeMat);
    handlebar.position.set(0, wheelR + 0.6, spec.length * 0.24);
    chassis.add(handlebar);

    if (spec.bodyStyle === 'sportbike') {
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.45), bodyPaintMat);
      fairing.position.set(0, wheelR + 0.42, spec.length * 0.32);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), glassMat);
      visor.position.set(0, wheelR + 0.64, spec.length * 0.34);
      visor.rotation.x = -0.5;
      chassis.add(fairing, visor);
    }

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, wheelR + 0.46, spec.length * 0.42);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), taillightMat);
    tl.position.set(0, wheelR + 0.36, -spec.length * 0.42);
    chassis.add(hl, tl);

    const fPivot = new THREE.Group();
    fPivot.position.set(0, wheelR, spec.length * 0.36);
    const fWheel = makeWheel(wheelR, wheelW);
    fPivot.add(fWheel);
    root.add(fPivot);
    frontWheels.push(fPivot);
    allWheels.push(fWheel);

    const rPivot = new THREE.Group();
    rPivot.position.set(0, wheelR, -spec.length * 0.36);
    const rWheel = makeWheel(wheelR, wheelW);
    rPivot.add(rWheel);
    root.add(rPivot);
    allWheels.push(rWheel);
  }

  let headlightSpot: THREE.SpotLight | null = null;
  if (enableSpotLight) {
    headlightSpot = new THREE.SpotLight('#fffbeb', 0, 38, Math.PI / 5, 0.55, 1.4);
    headlightSpot.position.set(0, 0.85, spec.length * 0.46);
    headlightSpot.target.position.set(0, 0.1, spec.length * 0.46 + 14);
    chassis.add(headlightSpot, headlightSpot.target);
  }

  const updateVisuals = (
    wheelSpin: number,
    steerAngle: number,
    pitch: number,
    roll: number,
    braking: boolean,
    lightsOn: boolean
  ) => {
    chassis.rotation.x = pitch;
    chassis.rotation.z = roll;
    for (let i = 0; i < frontWheels.length; i++) {
      frontWheels[i].rotation.y = steerAngle;
    }
    for (let i = 0; i < allWheels.length; i++) {
      allWheels[i].rotation.x = wheelSpin;
    }
    headlightMat.emissiveIntensity = lightsOn ? 2.4 : 0.15;
    taillightMat.emissiveIntensity = braking ? 2.6 : lightsOn ? 0.9 : 0.25;
    if (headlightSpot) {
      headlightSpot.intensity = lightsOn ? 3.5 : 0;
    }
  };

  return {
    root,
    chassis,
    bodyPaintMat,
    frontWheels,
    allWheels,
    headlightMat,
    taillightMat,
    headlightSpot,
    updateVisuals,
  };
}

export function buildPropertyInteriorGroup(
  prop: PropertyDef,
  owned: OwnedPropertyState
): THREE.Group {
  const g = new THREE.Group();
  // Placed high underground/offset at (0, -60, 0) isolated interior studio
  g.position.set(0, -60, 0);

  const floorMat = new THREE.MeshStandardMaterial({
    color: owned.furnitureStyle === 'luxury' ? '#451a03' : owned.furnitureStyle === 'modern' ? '#cbd5e1' : '#a8a29e',
    roughness: owned.furnitureStyle === 'luxury' ? 0.25 : 0.6,
    metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: owned.wallColor || prop.interiorAccent,
    roughness: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
  const couchMat = new THREE.MeshStandardMaterial({
    color: owned.furnitureStyle === 'luxury' ? '#7c2d12' : owned.furnitureStyle === 'modern' ? '#1e293b' : '#475569',
    roughness: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.45 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#38bdf8',
    emissiveIntensity: 0.5,
    roughness: 0.1,
  });

  // Floor (16m x 14m)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 14), floorMat);
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  g.add(floor);

  // Walls (Back, Left, Right, Front with doorway frame)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 0.3), wallMat);
  backWall.position.set(0, 2.25, -7);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.5, 14), wallMat);
  leftWall.position.set(-8, 2.25, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = 8;
  const frontWallL = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.5, 0.3), trimMat);
  frontWallL.position.set(-4.75, 2.25, 7);
  const frontWallR = frontWallL.clone();
  frontWallR.position.x = 4.75;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 14), trimMat);
  ceiling.position.y = 4.65;
  g.add(backWall, leftWall, rightWall, frontWallL, frontWallR, ceiling);

  // Living room Sofa + Coffee Table + Rug + TV Console
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.04, 3.8),
    new THREE.MeshStandardMaterial({
      color: owned.furnitureStyle === 'luxury' ? '#fbbf24' : '#94a3b8',
      roughness: 0.9,
    })
  );
  rug.position.set(-2.2, 0.02, -1.5);
  g.add(rug);

  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 1.2), couchMat);
  sofaBase.position.set(-2.2, 0.28, -2.8);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 0.25), couchMat);
  sofaBack.position.set(-2.2, 0.72, -3.28);
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.95), woodMat);
  table.position.set(-2.2, 0.21, -1.1);
  g.add(sofaBase, sofaBack, table);

  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 0.6), woodMat);
  tvStand.position.set(-2.2, 0.25, 0.7);
  const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 0.08), screenMat);
  tvScreen.position.set(-2.2, 1.35, 0.7);
  g.add(tvStand, tvScreen);

  // Bedroom area on right side
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 3.2), woodMat);
  bedFrame.position.set(4.6, 0.22, -4.0);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.3, 2.9),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 })
  );
  mattress.position.set(4.6, 0.56, -4.0);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.32, 1.8),
    new THREE.MeshStandardMaterial({ color: prop.interiorAccent, roughness: 0.8 })
  );
  blanket.position.set(4.6, 0.57, -3.45);
  g.add(bedFrame, mattress, blanket);

  // Extra luxury chandelier / modern floor lamp
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 1.8, 10), trimMat);
  lampPost.position.set(0.6, 0.9, -4.5);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.36, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.9 })
  );
  lampShade.position.set(0.6, 1.85, -4.5);
  g.add(lampPost, lampShade);

  const interiorLight = new THREE.PointLight('#fff7ed', 2.4, 24, 1.2);
  interiorLight.position.set(0, 3.8, -1);
  g.add(interiorLight);

  return g;
}
