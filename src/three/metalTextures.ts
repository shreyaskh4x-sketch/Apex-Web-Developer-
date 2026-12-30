import * as THREE from 'three';

export interface ProceduralTextureSet {
  hammeredBump: THREE.CanvasTexture;
  brushedRoughness: THREE.CanvasTexture;
  engravedBump: THREE.CanvasTexture;
  pedestalColor: THREE.CanvasTexture;
  pedestalRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function pseudoRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createMetalTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Hand-hammered dimple bump map (linear data map)
  const [hammerCanvas, hCtx] = makeCanvas(512);
  hCtx.fillStyle = '#cfcfcf';
  hCtx.fillRect(0, 0, 512, 512);
  const randH = pseudoRandom(4207);
  const rows = 26;
  const cols = 26;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offsetX = r % 2 === 0 ? 0 : 9.5;
      const cx = (c * (512 / cols) + offsetX + (randH() - 0.5) * 4.5 + 512) % 512;
      const cy = (r * (512 / rows) + (randH() - 0.5) * 4.5 + 512) % 512;
      const rad = 8.5 + randH() * 4.5;
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          const x = cx + ox;
          const y = cy + oy;
          if (x < -rad || x > 512 + rad || y < -rad || y > 512 + rad) continue;
          const grad = hCtx.createRadialGradient(x, y, rad * 0.1, x, y, rad);
          grad.addColorStop(0, 'rgba(65,65,65,0.72)');
          grad.addColorStop(0.7, 'rgba(180,180,180,0.45)');
          grad.addColorStop(1, 'rgba(235,235,235,0)');
          hCtx.fillStyle = grad;
          hCtx.beginPath();
          hCtx.arc(x, y, rad, 0, Math.PI * 2);
          hCtx.fill();
        }
      }
    }
  }
  const hammeredBump = new THREE.CanvasTexture(hammerCanvas);
  hammeredBump.wrapS = THREE.RepeatWrapping;
  hammeredBump.wrapT = THREE.RepeatWrapping;
  hammeredBump.repeat.set(3, 2);
  hammeredBump.anisotropy = aniso;

  // 2. Brushed metal roughness map (linear)
  const [brushCanvas, bCtx] = makeCanvas(512);
  bCtx.fillStyle = '#4c4c4c';
  bCtx.fillRect(0, 0, 512, 512);
  const randB = pseudoRandom(9131);
  for (let i = 0; i < 1600; i++) {
    const y = randB() * 512;
    const tone = Math.floor(40 + randB() * 95);
    bCtx.strokeStyle = `rgba(${tone},${tone},${tone},0.35)`;
    bCtx.lineWidth = 0.5 + randB() * 1.4;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y + (randB() - 0.5) * 1.2);
    bCtx.stroke();
  }
  const brushedRoughness = new THREE.CanvasTexture(brushCanvas);
  brushedRoughness.wrapS = THREE.RepeatWrapping;
  brushedRoughness.wrapT = THREE.RepeatWrapping;
  brushedRoughness.repeat.set(2, 2);
  brushedRoughness.anisotropy = aniso;

  // 3. Engraved floral lotus band bump map (linear)
  const [engCanvas, eCtx] = makeCanvas(512);
  eCtx.fillStyle = '#d8d8d8';
  eCtx.fillRect(0, 0, 512, 512);
  eCtx.strokeStyle = '#4a4a4a';
  eCtx.lineWidth = 3;
  // Concentric ornamental rings
  for (const r of [90, 118, 172, 200, 224]) {
    eCtx.beginPath();
    eCtx.arc(256, 256, r, 0, Math.PI * 2);
    eCtx.stroke();
  }
  // Lotus petal arcs
  const petals = 24;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const x1 = 256 + Math.cos(a) * 124;
    const y1 = 256 + Math.sin(a) * 124;
    const x2 = 256 + Math.cos(a) * 166;
    const y2 = 256 + Math.sin(a) * 166;
    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.quadraticCurveTo(
      256 + Math.cos(a + 0.12) * 146,
      256 + Math.sin(a + 0.12) * 146,
      x2,
      y2,
    );
    eCtx.quadraticCurveTo(
      256 + Math.cos(a - 0.12) * 146,
      256 + Math.sin(a - 0.12) * 146,
      x1,
      y1,
    );
    eCtx.stroke();
  }
  const engravedBump = new THREE.CanvasTexture(engCanvas);
  engravedBump.anisotropy = aniso;

  // 4. Dark basalt stone pedestal albedo (SRGBColorSpace)
  const [stoneCanvas, sCtx] = makeCanvas(512);
  sCtx.fillStyle = '#262421';
  sCtx.fillRect(0, 0, 512, 512);
  const randS = pseudoRandom(5519);
  for (let i = 0; i < 6500; i++) {
    const x = randS() * 512;
    const y = randS() * 512;
    const r = 0.7 + randS() * 2.2;
    const shade = Math.floor(24 + randS() * 28);
    sCtx.fillStyle = `rgba(${shade + 2},${shade},${shade - 2},0.38)`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  // Subtle stone veining
  sCtx.strokeStyle = 'rgba(72,66,58,0.18)';
  sCtx.lineWidth = 1.2;
  for (let v = 0; v < 9; v++) {
    let x = randS() * 512;
    let y = randS() * 512;
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    for (let step = 0; step < 12; step++) {
      x += (randS() - 0.35) * 44;
      y += (randS() - 0.5) * 32;
      sCtx.lineTo(x, y);
    }
    sCtx.stroke();
  }
  const pedestalColor = new THREE.CanvasTexture(stoneCanvas);
  pedestalColor.colorSpace = THREE.SRGBColorSpace;
  pedestalColor.wrapS = THREE.RepeatWrapping;
  pedestalColor.wrapT = THREE.RepeatWrapping;
  pedestalColor.anisotropy = aniso;

  // 5. Stone roughness map
  const [srCanvas, srCtx] = makeCanvas(256);
  srCtx.fillStyle = '#d4d4d4';
  srCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const g = Math.floor(170 + randS() * 65);
    srCtx.fillStyle = `rgba(${g},${g},${g},0.45)`;
    srCtx.fillRect(randS() * 256, randS() * 256, 3 + randS() * 6, 3 + randS() * 6);
  }
  const pedestalRoughness = new THREE.CanvasTexture(srCanvas);
  pedestalRoughness.wrapS = THREE.RepeatWrapping;
  pedestalRoughness.wrapT = THREE.RepeatWrapping;

  // 6. Soft radial contact shadow plane
  const [shCanvas, shCtx] = makeCanvas(256);
  const shGrad = shCtx.createRadialGradient(128, 128, 16, 128, 128, 122);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.78)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shCanvas);

  return {
    hammeredBump,
    brushedRoughness,
    engravedBump,
    pedestalColor,
    pedestalRoughness,
    contactShadow,
    dispose: () => {
      hammeredBump.dispose();
      brushedRoughness.dispose();
      engravedBump.dispose();
      pedestalColor.dispose();
      pedestalRoughness.dispose();
      contactShadow.dispose();
    },
  };
}
