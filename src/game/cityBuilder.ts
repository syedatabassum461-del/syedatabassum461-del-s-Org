import * as THREE from 'three';
import {
  BEACH_START_Z,
  BLOCK_MARGIN,
  BuildingFootprint,
  CITY_DATA,
  ROAD_COORDS,
  ROAD_HALF_WIDTH,
  WATER_START_Z,
} from './cityLayout';
import { ProceduralTextureSet } from './textures';

export interface TrafficSignalVisual {
  x: number;
  z: number;
  nsRed: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

export interface CitySceneHandles {
  cityGroup: THREE.Group;
  roadMaterial: THREE.MeshStandardMaterial;
  glassMaterial: THREE.MeshStandardMaterial;
  streetBulbMaterial: THREE.MeshStandardMaterial;
  oceanMaterial: THREE.MeshStandardMaterial;
  oceanUniforms: { uTime: { value: number } };
  trafficSignals: TrafficSignalVisual[];
  spotRings: Map<string, THREE.Mesh>;
  missionBeacon: THREE.Group;
  missionRingMat: THREE.MeshBasicMaterial;
}

export function buildCityEnvironment(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): CitySceneHandles {
  const cityGroup = new THREE.Group();

  // --- 1. BASE TERRAIN (Extended horizon terrain so no floating void) ---
  const baseGroundMat = new THREE.MeshStandardMaterial({
    color: '#3f6212',
    roughness: 0.92,
    metalness: 0.0,
  });
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), baseGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.15, -40);
  outerGround.receiveShadow = true;
  cityGroup.add(outerGround);

  // City concrete/urban base pad (-205..205, z -205..194)
  const cityPadMat = new THREE.MeshStandardMaterial({
    color: '#4b5563',
    roughness: 0.88,
    metalness: 0.04,
  });
  const cityPad = new THREE.Mesh(new THREE.BoxGeometry(410, 0.2, 400), cityPadMat);
  cityPad.position.set(0, -0.1, -6);
  cityPad.receiveShadow = true;
  cityGroup.add(cityPad);

  // --- 2. INTERCONNECTED ROADS, LANE LINES & SIDEWALKS ---
  const roadMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.06,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.sidewalkMap,
    roughness: 0.86,
    metalness: 0.02,
  });

  const lineMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Sidewalk blocks (38m x 38m raised pads between roads)
  const blockGeo = new THREE.BoxGeometry(38, 0.14, 38);
  const blockCoords = [-150, -90, -30, 30, 90, 150];
  const blockInst = new THREE.InstancedMesh(blockGeo, sidewalkMat, blockCoords.length * blockCoords.length);
  blockInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let bi = 0;
  for (const bx of blockCoords) {
    for (const bz of blockCoords) {
      dummy.position.set(bx, 0.03, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      blockInst.setMatrixAt(bi++, dummy.matrix);
    }
  }
  blockInst.instanceMatrix.needsUpdate = true;
  blockInst.computeBoundingSphere();
  cityGroup.add(blockInst);

  // Road strips (N/S and E/W)
  const nsRoadGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 386);
  nsRoadGeo.rotateX(-Math.PI / 2);
  const ewRoadGeo = new THREE.PlaneGeometry(386, ROAD_HALF_WIDTH * 2);
  ewRoadGeo.rotateX(-Math.PI / 2);

  for (const rc of ROAD_COORDS) {
    const ns = new THREE.Mesh(nsRoadGeo, roadMaterial);
    ns.position.set(rc, 0.015, -2);
    ns.receiveShadow = true;
    cityGroup.add(ns);

    const ew = new THREE.Mesh(ewRoadGeo, roadMaterial);
    ew.position.set(0, 0.02, rc);
    ew.receiveShadow = true;
    cityGroup.add(ew);

    // Center yellow divider stripes along straight segments
    for (const seg of blockCoords) {
      const stripeNS = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 32), yellowLineMat);
      stripeNS.rotation.x = -Math.PI / 2;
      stripeNS.position.set(rc, 0.03, seg);
      cityGroup.add(stripeNS);

      if (!(rc === -120 && Math.abs(seg) <= 35)) {
        const stripeEW = new THREE.Mesh(new THREE.PlaneGeometry(32, 0.24), yellowLineMat);
        stripeEW.rotation.x = -Math.PI / 2;
        stripeEW.position.set(seg, 0.03, rc);
        cityGroup.add(stripeEW);
      }
    }
  }

  // --- 3. ELEVATED SKYLINE HIGHWAY OVERPASS BRIDGE (z = -120, x = -50..50) ---
  const bridgeGroup = new THREE.Group();
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.78, metalness: 0.1 });
  const railMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.6 });

  const flatSpan = new THREE.Mesh(new THREE.BoxGeometry(46, 0.5, 14), bridgeDeckMat);
  flatSpan.position.set(0, 4.0, -120);
  flatSpan.castShadow = true;
  flatSpan.receiveShadow = true;
  bridgeGroup.add(flatSpan);

  // Ramps on West & East sides
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 14), bridgeDeckMat);
    ramp.position.set(side * 37, 2.0, -120);
    ramp.rotation.z = -side * Math.atan2(4.0, 29.5);
    ramp.receiveShadow = true;
    bridgeGroup.add(ramp);

    // Guardrails on bridge flat span
    const rail = new THREE.Mesh(new THREE.BoxGeometry(46, 0.85, 0.35), railMat);
    rail.position.set(0, 4.65, -120 + side * 6.8);
    bridgeGroup.add(rail);
  }
  // Bridge support pillars (avoiding x=0 underpass road)
  for (const px of [-20, -12, 12, 20]) {
    for (const pz of [-125, -115]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 4.0, 10), railMat);
      pillar.position.set(px, 2.0, pz);
      pillar.castShadow = true;
      bridgeGroup.add(pillar);
    }
  }
  cityGroup.add(bridgeGroup);

  // --- 4. BEACH, BOARDWALK & ANIMATED PBR OCEAN ---
  const sandMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.sandMap,
    roughness: 0.92,
    metalness: 0.0,
  });
  const beach = new THREE.Mesh(new THREE.BoxGeometry(480, 0.5, 42), sandMat);
  beach.position.set(0, -0.32, BEACH_START_Z + 14);
  beach.rotation.x = 0.045;
  beach.receiveShadow = true;
  cityGroup.add(beach);

  // Wooden Waterfront Boardwalk along z = 191
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.78 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(380, 0.24, 5.5), boardwalkMat);
  boardwalk.position.set(0, 0.14, 191);
  boardwalk.receiveShadow = true;
  cityGroup.add(boardwalk);

  // Sunset Pier jutting into the ocean at x = 0
  const pier = new THREE.Mesh(new THREE.BoxGeometry(8, 0.35, 34), boardwalkMat);
  pier.position.set(0, 0.45, 208);
  pier.castShadow = true;
  cityGroup.add(pier);

  const oceanUniforms = { uTime: { value: 0 } };
  const oceanMaterial = new THREE.MeshStandardMaterial({
    color: '#0284c7',
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.9,
  });
  if (!isSoftwareGl) {
    oceanMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = oceanUniforms.uTime;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          transformed.z += sin(position.x * 0.09 + uTime * 1.4) * 0.22 + cos(position.y * 0.12 + uTime * 1.1) * 0.18;
          `
        );
    };
  }
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(900, 320, isSoftwareGl ? 8 : 48, isSoftwareGl ? 4 : 24), oceanMaterial);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.75, WATER_START_Z + 145);
  cityGroup.add(ocean);

  // --- 5. NATURAL PERIMETER HILLS (bounding West, North, East horizon) ---
  const hillMat = new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.95 });
  const hillCoords: [number, number, number, number][] = [
    [-280, -240, 85, 36],
    [-140, -265, 95, 42],
    [20, -270, 110, 48],
    [180, -260, 90, 38],
    [275, -140, 80, 35],
    [280, 40, 85, 32],
    [-275, -60, 80, 34],
    [-280, 110, 75, 28],
  ];
  for (const [hx, hz, hr, hh] of hillCoords) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 9), hillMat);
    hill.position.set(hx, hh * 0.42, hz);
    cityGroup.add(hill);
  }

  // --- 6. PARKS & PLAYGROUNDS ---
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.grassMap,
    roughness: 0.9,
  });
  for (const park of CITY_DATA.parkAreas) {
    const turf = new THREE.Mesh(new THREE.BoxGeometry(park.w, 0.12, park.d), grassMat);
    turf.position.set(park.x, 0.12, park.z);
    turf.receiveShadow = true;
    cityGroup.add(turf);

    // Central park fountain / playground ring
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.1, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 })
    );
    basin.position.set(park.x, 0.4, park.z);
    const waterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.2 })
    );
    waterDisc.position.set(park.x, 0.62, park.z);
    cityGroup.add(basin, waterDisc);
  }

  // --- 7. BUILDINGS (Multi-part composite architectural silhouettes) ---
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.glassFacadeMap,
    emissive: '#ffffff',
    emissiveMap: textures.glassFacadeEmissive,
    emissiveIntensity: 0.15,
    roughness: 0.22,
    metalness: 0.55,
  });

  const buildArchitecturalMesh = (b: BuildingFootprint) => {
    const g = new THREE.Group();
    g.position.set(b.x, 0.1, b.z);

    const wallMat = new THREE.MeshStandardMaterial({
      color: b.color,
      map: b.style === 'house' || b.style === 'apartment' || b.style === 'railway' ? textures.brickFacadeMap : null,
      roughness: b.style === 'skyscraper' ? 0.35 : 0.78,
      metalness: b.style === 'skyscraper' ? 0.45 : 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: b.accentColor,
      roughness: 0.35,
      metalness: 0.3,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });

    if (b.style === 'skyscraper') {
      // Base podium + main glass tower + stepped crown + spire
      const podium = new THREE.Mesh(new THREE.BoxGeometry(b.w, 6, b.d), wallMat);
      podium.position.y = 3;
      podium.castShadow = true;
      podium.receiveShadow = true;

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.84, b.h - 10, b.d * 0.84), glassMaterial);
      shaft.position.y = 6 + (b.h - 10) / 2;
      shaft.castShadow = true;

      const crown = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.58, 4, b.d * 0.58), accentMat);
      crown.position.y = b.h - 2;

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.6, 10, 8), accentMat);
      spire.position.y = b.h + 5;
      g.add(podium, shaft, crown, spire);
    } else if (b.style === 'petrol') {
      // Canopy over pumps + convenience kiosk
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.55, 4.2, b.d * 0.45), wallMat);
      kiosk.position.set(-b.w * 0.18, 2.1, -b.d * 0.22);
      kiosk.castShadow = true;

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.7, b.d * 0.7), accentMat);
      canopy.position.set(0, 5.2, b.d * 0.12);
      canopy.castShadow = true;

      for (const px of [-b.w * 0.28, b.w * 0.28]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.0, 0.55), wallMat);
        col.position.set(px, 2.5, b.d * 0.12);
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 0.6), accentMat);
        pump.position.set(px, 0.9, b.d * 0.26);
        g.add(col, pump);
      }
      g.add(kiosk, canopy);
    } else if (b.style === 'hospital') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      body.position.y = b.h / 2;
      body.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 1.4, b.d + 0.3), accentMat);
      band.position.y = b.h - 2.2;
      // Red Cross Sign
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.4), accentMat);
      crossH.position.set(0, b.h * 0.6, b.d / 2 + 0.25);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 0.4), accentMat);
      crossV.position.copy(crossH.position);
      // Helipad on roof
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(5, 5, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
      );
      pad.position.y = b.h + 0.15;
      g.add(body, band, crossH, crossV, pad);
    } else if (b.style === 'airport') {
      const terminal = new THREE.Mesh(new THREE.BoxGeometry(b.w, 8, b.d), wallMat);
      terminal.position.y = 4;
      terminal.castShadow = true;
      const glassWing = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.85, 5.5, b.d + 0.4), glassMaterial);
      glassWing.position.y = 3.5;
      // ATC Control Tower
      const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.6, 18, 10), wallMat);
      towerShaft.position.set(b.w * 0.42, 9, -b.d * 0.25);
      const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 2.6, 3.2, 10), glassMaterial);
      towerCab.position.set(b.w * 0.42, 19.5, -b.d * 0.25);
      g.add(terminal, glassWing, towerShaft, towerCab);
    } else if (b.style === 'house') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h * 0.68, b.d), wallMat);
      base.position.y = b.h * 0.34;
      base.castShadow = true;
      base.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, b.h * 0.42, 4), accentMat);
      roof.position.y = b.h * 0.68 + b.h * 0.21;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.25), roofMat);
      door.position.set(0, 1.3, b.d / 2 + 0.1);
      g.add(base, roof, door);
    } else {
      // Mall, Police, Railway, Industrial, Apartments, Bistro, Garage
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      base.position.y = b.h / 2;
      base.castShadow = true;
      base.receiveShadow = true;

      const trim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 1.2, b.d + 0.4), accentMat);
      trim.position.y = b.h - 1.2;

      const facadeGlass = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.72, Math.min(b.h * 0.6, 8), b.d + 0.25),
        glassMaterial
      );
      facadeGlass.position.y = Math.min(b.h * 0.42, 4.5);

      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.85, 0.8, b.d * 0.85), roofMat);
      roofCap.position.y = b.h + 0.4;
      g.add(base, trim, facadeGlass, roofCap);
    }

    cityGroup.add(g);
  };

  for (const b of CITY_DATA.buildings) {
    buildArchitecturalMesh(b);
  }

  // --- 8. AIRPORT RUNWAY + PARKED JET + RAILWAY TRACKS & TRAIN ---
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 90),
    new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.8 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-150, 0.04, -108);
  cityGroup.add(runway);

  // Parked Jet at Airport
  const jetGroup = new THREE.Group();
  jetGroup.position.set(-150, 1.8, -120);
  const jetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.4 });
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 14, 12), jetMat);
  fuselage.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(14, 0.25, 3.2), jetMat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.4, 2.2), new THREE.MeshStandardMaterial({ color: '#0284c7' }));
  tail.position.set(0, 1.8, -6);
  jetGroup.add(fuselage, wing, tail);
  cityGroup.add(jetGroup);

  // Railway tracks + Commuter Train behind Railway Station
  const trackBed = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.18, 120),
    new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.9 })
  );
  trackBed.position.set(-109, 0.1, 32);
  const trainBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.1, 24),
    new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.3, metalness: 0.5 })
  );
  trainBody.position.set(-109, 1.75, 32);
  cityGroup.add(trackBed, trainBody);

  // --- 9. INSTANCED TREES & PALMS ---
  const oaks = CITY_DATA.treePositions.filter((t) => t.kind === 'oak');
  const palms = CITY_DATA.treePositions.filter((t) => t.kind === 'palm');

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });

  if (oaks.length > 0) {
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7), trunkMat, oaks.length);
    const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.2, 1), leafMat, oaks.length);
    crownInst.castShadow = true;

    oaks.forEach((t, i) => {
      dummy.position.set(t.x, 1.6 * t.scale, t.z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 4.1 * t.scale, t.z);
      dummy.scale.set(t.scale, t.scale * 1.15, t.scale);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      const shade = 0.85 + (i % 4) * 0.08;
      crownInst.setColorAt(i, new THREE.Color(0.18 * shade, 0.52 * shade, 0.22 * shade));
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    cityGroup.add(trunkInst, crownInst);
  }

  if (palms.length > 0) {
    const palmTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.35, 6.2, 7), trunkMat, palms.length);
    const palmCrownInst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 1.4, 6), leafMat, palms.length);
    palms.forEach((t, i) => {
      dummy.position.set(t.x, 3.1 * t.scale, t.z);
      dummy.rotation.set(0, i * 0.9, 0.06);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + 0.15, 6.3 * t.scale, t.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.updateMatrix();
      palmCrownInst.setMatrixAt(i, dummy.matrix);
      palmCrownInst.setColorAt(i, new THREE.Color('#22c55e'));
    });
    palmTrunkInst.instanceMatrix.needsUpdate = true;
    palmCrownInst.instanceMatrix.needsUpdate = true;
    if (palmCrownInst.instanceColor) palmCrownInst.instanceColor.needsUpdate = true;
    palmTrunkInst.computeBoundingSphere();
    palmCrownInst.computeBoundingSphere();
    cityGroup.add(palmTrunkInst, palmCrownInst);
  }

  // --- 10. INSTANCED STREET LIGHTS ---
  const streetLightsCoords: [number, number][] = [];
  for (const rc of [-120, -60, 0, 60, 120]) {
    for (const seg of [-150, -90, -30, 30, 90, 150]) {
      streetLightsCoords.push([rc + 8.5, seg]);
    }
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.7 });
  const streetBulbMaterial = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fde047',
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.15, 6.0, 6), poleMat, streetLightsCoords.length);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.22, 0.35), streetBulbMaterial, streetLightsCoords.length);
  streetLightsCoords.forEach(([sx, sz], i) => {
    dummy.position.set(sx, 3.0, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx - 0.35, 6.0, sz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  cityGroup.add(poleInst, bulbInst);

  // --- 11. TRAFFIC LIGHTS AT KEY INTERSECTIONS ---
  const trafficSignals: TrafficSignalVisual[] = [];
  const signalCoords = [-60, 0, 60];
  for (const ix of signalCoords) {
    for (const iz of signalCoords) {
      const sigGroup = new THREE.Group();
      sigGroup.position.set(ix + 8.5, 0.1, iz + 8.5);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.2, 8), poleMat);
      mast.position.y = 2.6;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.6), new THREE.MeshStandardMaterial({ color: '#111827' }));
      box.position.y = 4.9;

      const nsRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0 });
      const nsGreen = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.8 });
      const ewRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.8 });
      const ewGreen = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 0 });

      const nsR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), nsRed);
      nsR.position.set(0, 5.25, 0.32);
      const nsG = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), nsGreen);
      nsG.position.set(0, 4.55, 0.32);

      const ewR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), ewRed);
      ewR.position.set(0.32, 5.25, 0);
      const ewG = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), ewGreen);
      ewG.position.set(0.32, 4.55, 0);

      sigGroup.add(mast, box, nsR, nsG, ewR, ewG);
      cityGroup.add(sigGroup);
      trafficSignals.push({ x: ix, z: iz, nsRed, nsGreen, ewRed, ewGreen });
    }
  }

  // --- 12. INTERACTIVE SPOT RINGS & MISSION BEACON ---
  const spotRings = new Map<string, THREE.Mesh>();
  const spotColors: Record<string, string> = {
    petrol: '#22c55e',
    garage: '#38bdf8',
    shop_clothes: '#a855f7',
    shop_food: '#f97316',
    job_hub: '#facc15',
    property: '#10b981',
    hospital: '#ef4444',
    police: '#3b82f6',
  };
  for (const spot of CITY_DATA.spots) {
    const ringGeo = new THREE.RingGeometry(1.4, 2.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: spotColors[spot.kind] ?? '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(spot.x, 0.16, spot.z);
    cityGroup.add(ring);
    spotRings.set(spot.id, ring);
  }

  // Mission Destination Beacon (pillar of light + pulsing ground ring)
  const missionBeacon = new THREE.Group();
  missionBeacon.visible = false;
  const missionRingMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const mRingGeo = new THREE.RingGeometry(2.6, 3.6, 32);
  mRingGeo.rotateX(-Math.PI / 2);
  const mRing = new THREE.Mesh(mRingGeo, missionRingMat);
  mRing.position.y = 0.18;
  const mColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 48, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  mColumn.position.y = 24;
  missionBeacon.add(mRing, mColumn);
  cityGroup.add(missionBeacon);

  return {
    cityGroup,
    roadMaterial,
    glassMaterial,
    streetBulbMaterial,
    oceanMaterial,
    oceanUniforms,
    trafficSignals,
    spotRings,
    missionBeacon,
    missionRingMat,
  };
}
