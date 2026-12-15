import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  glassFacadeMap: THREE.CanvasTexture;
  glassFacadeEmissive: THREE.CanvasTexture;
  brickFacadeMap: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Asphalt Road Texture (seamless tile)
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#262930';
  asphCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 30 + ((i * 29) % 24);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    asphCtx.fillRect(x, y, 2, 2);
  }
  const asphaltMap = new THREE.CanvasTexture(asphC);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(24, 24);
  asphaltMap.anisotropy = aniso;

  // Asphalt micro-bump (linear)
  const [bumpC, bumpCtx] = makeCanvas(256, 256);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const g = 90 + ((i * 41) % 85);
    bumpCtx.fillStyle = `rgb(${g},${g},${g})`;
    bumpCtx.fillRect(x, y, 2, 2);
  }
  const asphaltBump = new THREE.CanvasTexture(bumpC);
  asphaltBump.wrapS = asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.repeat.set(30, 30);

  // 2. Sidewalk Paver Texture
  const [sideC, sideCtx] = makeCanvas(256, 256);
  sideCtx.fillStyle = '#9ca3af';
  sideCtx.fillRect(0, 0, 256, 256);
  sideCtx.strokeStyle = '#6b7280';
  sideCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    sideCtx.beginPath();
    sideCtx.moveTo(i, 0);
    sideCtx.lineTo(i, 256);
    sideCtx.stroke();
    sideCtx.beginPath();
    sideCtx.moveTo(0, i);
    sideCtx.lineTo(256, i);
    sideCtx.stroke();
  }
  const sidewalkMap = new THREE.CanvasTexture(sideC);
  sidewalkMap.colorSpace = THREE.SRGBColorSpace;
  sidewalkMap.wrapS = sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.repeat.set(6, 6);
  sidewalkMap.anisotropy = aniso;

  // 3. Grass Texture
  const [grassC, grassCtx] = makeCanvas(256, 256);
  grassCtx.fillStyle = '#3f7d3a';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    grassCtx.fillStyle = i % 2 === 0 ? '#4a8e43' : '#32682d';
    grassCtx.fillRect(x, y, 3, 3);
  }
  const grassMap = new THREE.CanvasTexture(grassC);
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(4, 4);
  grassMap.anisotropy = aniso;

  // 4. Beach Sand Texture
  const [sandC, sandCtx] = makeCanvas(256, 256);
  sandCtx.fillStyle = '#e6cf9f';
  sandCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113) % 256;
    sandCtx.fillStyle = i % 2 === 0 ? '#eddab1' : '#d8bf8c';
    sandCtx.fillRect(x, y, 2, 2);
  }
  const sandMap = new THREE.CanvasTexture(sandC);
  sandMap.colorSpace = THREE.SRGBColorSpace;
  sandMap.wrapS = sandMap.wrapT = THREE.RepeatWrapping;
  sandMap.repeat.set(16, 4);
  sandMap.anisotropy = aniso;

  // 5. Skyscraper Glass Window Grid + Night Emissive Map
  const [glassC, glassCtx] = makeCanvas(256, 512);
  const [emissC, emissCtx] = makeCanvas(256, 512);
  glassCtx.fillStyle = '#1e293b';
  glassCtx.fillRect(0, 0, 256, 512);
  emissCtx.fillStyle = '#000000';
  emissCtx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const wx = col * 32 + 5;
      const wy = row * 32 + 6;
      const lit = ((row * 7 + col * 13) % 5) !== 0;
      glassCtx.fillStyle = lit ? '#60a5fa' : '#334155';
      glassCtx.fillRect(wx, wy, 22, 20);
      if (lit) {
        const warm = (row + col) % 3 === 0;
        emissCtx.fillStyle = warm ? '#fde68a' : '#bae6fd';
        emissCtx.fillRect(wx, wy, 22, 20);
      }
    }
  }
  const glassFacadeMap = new THREE.CanvasTexture(glassC);
  glassFacadeMap.colorSpace = THREE.SRGBColorSpace;
  glassFacadeMap.wrapS = glassFacadeMap.wrapT = THREE.RepeatWrapping;
  glassFacadeMap.anisotropy = aniso;

  const glassFacadeEmissive = new THREE.CanvasTexture(emissC);
  glassFacadeEmissive.colorSpace = THREE.SRGBColorSpace;
  glassFacadeEmissive.wrapS = glassFacadeEmissive.wrapT = THREE.RepeatWrapping;

  // 6. Brick / Residential Wall Texture
  const [brickC, brickCtx] = makeCanvas(256, 256);
  brickCtx.fillStyle = '#e5e7eb';
  brickCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    brickCtx.fillStyle = '#d1d5db';
    brickCtx.fillRect(0, y, 256, 2);
  }
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      brickCtx.fillStyle = '#334155';
      brickCtx.fillRect(col * 64 + 16, row * 64 + 16, 32, 34);
      brickCtx.fillStyle = '#93c5fd';
      brickCtx.fillRect(col * 64 + 19, row * 64 + 19, 26, 28);
    }
  }
  const brickFacadeMap = new THREE.CanvasTexture(brickC);
  brickFacadeMap.colorSpace = THREE.SRGBColorSpace;
  brickFacadeMap.wrapS = brickFacadeMap.wrapT = THREE.RepeatWrapping;
  brickFacadeMap.anisotropy = aniso;

  // 7. Soft Radial Contact Shadow Disc
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.24)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(shadC);
  contactShadowTex.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    grassMap,
    sandMap,
    glassFacadeMap,
    glassFacadeEmissive,
    brickFacadeMap,
    contactShadowTex,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      sidewalkMap.dispose();
      grassMap.dispose();
      sandMap.dispose();
      glassFacadeMap.dispose();
      glassFacadeEmissive.dispose();
      brickFacadeMap.dispose();
      contactShadowTex.dispose();
    },
  };
}
