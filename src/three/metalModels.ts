import * as THREE from 'three';
import type { MetalFinish, ModelPreset } from '../../shared/types';
import type { ProceduralTextureSet } from './metalTextures';

export interface MetalMaterialPalette {
  primary: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshPhysicalMaterial;
  hammered: THREE.MeshPhysicalMaterial;
  engraved: THREE.MeshPhysicalMaterial;
  liner: THREE.MeshPhysicalMaterial;
  flame: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  petalWhite: THREE.MeshStandardMaterial;
  petalGold: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const FINISH_CONFIG: Record<
  MetalFinish,
  { color: number; accent: number; roughness: number; metalness: number; bumpScale: number }
> = {
  brass: { color: 0xd4a448, accent: 0xb8862e, roughness: 0.2, metalness: 0.96, bumpScale: 0.012 },
  copper: { color: 0xc9744a, accent: 0xa4542f, roughness: 0.22, metalness: 0.96, bumpScale: 0.022 },
  bronze: { color: 0x9c824c, accent: 0x6f5a30, roughness: 0.34, metalness: 0.92, bumpScale: 0.016 },
  steel: { color: 0xd2d6dc, accent: 0xb9934c, roughness: 0.16, metalness: 0.98, bumpScale: 0.008 },
  antique: { color: 0x9b793e, accent: 0x5c4420, roughness: 0.42, metalness: 0.88, bumpScale: 0.02 },
};

export function createMetalPalette(
  finish: MetalFinish,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): MetalMaterialPalette {
  const cfg = FINISH_CONFIG[finish];

  const primary = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    metalness: cfg.metalness,
    roughness: cfg.roughness,
    roughnessMap: textures.brushedRoughness,
    anisotropy: 0.65,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
  });

  const accent = new THREE.MeshPhysicalMaterial({
    color: cfg.accent,
    metalness: Math.min(0.95, cfg.metalness - 0.06),
    roughness: Math.min(0.68, cfg.roughness + 0.26),
    clearcoat: 0.1,
  });

  const hammered = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    metalness: cfg.metalness,
    roughness: Math.max(0.18, cfg.roughness + 0.03),
    bumpMap: textures.hammeredBump,
    bumpScale: cfg.bumpScale,
    anisotropy: 0.35,
  });

  const engraved = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    metalness: cfg.metalness - 0.04,
    roughness: Math.min(0.55, cfg.roughness + 0.14),
    bumpMap: textures.engravedBump,
    bumpScale: 0.024,
  });

  const liner = new THREE.MeshPhysicalMaterial({
    color: 0xd7dce0,
    metalness: 0.92,
    roughness: 0.28,
    roughnessMap: textures.brushedRoughness,
  });

  const flame = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff8a1f,
    emissiveIntensity: 2.2,
    roughness: 0.3,
    metalness: 0.0,
  });

  const water = new THREE.MeshPhysicalMaterial({
    color: 0x202b28,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.68 : 0.82,
    reflectivity: 0.9,
  });

  const petalWhite = new THREE.MeshStandardMaterial({
    color: 0xf6f1e6,
    roughness: 0.72,
    metalness: 0.0,
  });

  const petalGold = new THREE.MeshStandardMaterial({
    color: 0xe6a627,
    roughness: 0.65,
    metalness: 0.0,
  });

  return {
    primary,
    accent,
    hammered,
    engraved,
    liner,
    flame,
    water,
    petalWhite,
    petalGold,
    dispose: () => {
      primary.dispose();
      accent.dispose();
      hammered.dispose();
      engraved.dispose();
      liner.dispose();
      flame.dispose();
      water.dispose();
      petalWhite.dispose();
      petalGold.dispose();
    },
  };
}

function enableShadows(group: THREE.Group, cast: boolean): void {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = true;
    }
  });
}

function groundGroup(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (Number.isFinite(box.min.y)) {
    group.position.y -= box.min.y;
  }
}

function makeFlameMesh(palette: MetalMaterialPalette, scale = 1): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.035 * scale, 0.04 * scale),
    new THREE.Vector2(0.028 * scale, 0.1 * scale),
    new THREE.Vector2(0.01 * scale, 0.16 * scale),
    new THREE.Vector2(0.0, 0.2 * scale),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  const mesh = new THREE.Mesh(geo, palette.flame);
  mesh.userData.isFlame = true;
  mesh.castShadow = false;
  return mesh;
}

export function buildMetalModel(
  preset: ModelPreset,
  palette: MetalMaterialPalette,
  castShadows: boolean,
): THREE.Group {
  const root = new THREE.Group();
  root.name = `vessel_${preset}`;

  if (preset === 'lamp') {
    // Kamakshi Amman Vilakku: stepped lotus base, waisted pillar, wide oil bowl, arched prabhavali, finial & flames
    const basePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.72, 0.0),
      new THREE.Vector2(0.74, 0.08),
      new THREE.Vector2(0.64, 0.16),
      new THREE.Vector2(0.68, 0.24),
      new THREE.Vector2(0.46, 0.36),
      new THREE.Vector2(0.32, 0.44),
      new THREE.Vector2(0.38, 0.56),
      new THREE.Vector2(0.28, 0.72),
      new THREE.Vector2(0.0, 0.72),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(basePts, 48), palette.accent));

    // Decorative lotus petal skirt around foot
    const petalGeo = new THREE.SphereGeometry(0.11, 10, 8);
    petalGeo.scale(1.0, 0.55, 0.65);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, palette.primary);
      p.position.set(Math.cos(a) * 0.62, 0.18, Math.sin(a) * 0.62);
      p.rotation.y = -a + Math.PI / 2;
      p.rotation.x = 0.45;
      root.add(p);
    }

    // Wide fluted oil reservoir bowl
    const bowlPts = [
      new THREE.Vector2(0.26, 0.68),
      new THREE.Vector2(0.58, 0.78),
      new THREE.Vector2(0.78, 0.94),
      new THREE.Vector2(0.84, 1.02),
      new THREE.Vector2(0.76, 1.04),
      new THREE.Vector2(0.62, 0.9),
      new THREE.Vector2(0.2, 0.8),
      new THREE.Vector2(0.0, 0.78),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 48), palette.hammered));

    // Dark oil surface
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.64, 32), palette.water);
    oil.rotation.x = -Math.PI / 2;
    oil.position.y = 0.92;
    root.add(oil);

    // 5 wick spouts + warm flames along front arc
    for (let i = -2; i <= 2; i++) {
      const ang = Math.PI / 2 + i * 0.36;
      const spout = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.24, 12),
        palette.primary,
      );
      spout.position.set(Math.cos(ang) * 0.84, 1.0, Math.sin(ang) * 0.84);
      spout.rotation.z = -Math.cos(ang) * (Math.PI / 2 - 0.15);
      spout.rotation.x = Math.sin(ang) * (Math.PI / 2 - 0.15);
      root.add(spout);

      const flame = makeFlameMesh(palette, i === 0 ? 1.05 : 0.85);
      flame.position.set(Math.cos(ang) * 0.88, 1.02, Math.sin(ang) * 0.88);
      root.add(flame);
    }

    // Carved prabhavali backrest arch
    const archShape = new THREE.Shape();
    archShape.moveTo(-0.56, 0.0);
    archShape.lineTo(-0.58, 0.45);
    archShape.absarc(0, 0.45, 0.58, Math.PI, 0, true);
    archShape.lineTo(0.56, 0.0);
    archShape.lineTo(0.4, 0.0);
    archShape.lineTo(0.4, 0.42);
    archShape.absarc(0, 0.42, 0.4, 0, Math.PI, false);
    archShape.lineTo(-0.4, 0.0);
    archShape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 28,
    });
    const arch = new THREE.Mesh(archGeo, palette.primary);
    arch.position.set(0, 0.96, -0.32);
    root.add(arch);

    // Inner medallion & deity relief silhouette
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.09, 24), palette.accent);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 1.38, -0.26);
    root.add(medallion);

    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 16), palette.primary);
    torso.position.set(0, 1.32, -0.2);
    root.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), palette.primary);
    head.position.set(0, 1.52, -0.19);
    root.add(head);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 12), palette.accent);
    crown.position.set(0, 1.66, -0.19);
    root.add(crown);

    // Top kalash finial
    const finial = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.12, 0.04),
      new THREE.Vector2(0.08, 0.14),
      new THREE.Vector2(0.1, 0.2),
      new THREE.Vector2(0.02, 0.32),
      new THREE.Vector2(0, 0.34),
    ], 18), palette.primary);
    finial.position.set(0, 2.0, -0.26);
    root.add(finial);
  } else if (preset === 'uruli') {
    // Wide Kansa Bronze Uruli with curved side handles, water, floating flowers & brass diyas
    const outerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.55, 0.0),
      new THREE.Vector2(0.82, 0.08),
      new THREE.Vector2(1.06, 0.28),
      new THREE.Vector2(1.16, 0.48),
      new THREE.Vector2(1.12, 0.62),
      new THREE.Vector2(1.26, 0.68),
      new THREE.Vector2(1.24, 0.72),
      new THREE.Vector2(1.05, 0.66),
      new THREE.Vector2(1.0, 0.46),
      new THREE.Vector2(0.86, 0.24),
      new THREE.Vector2(0.52, 0.09),
      new THREE.Vector2(0.0, 0.08),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(outerPts, 56), palette.hammered));

    // Shoulder decorative collar ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.032, 12, 56), palette.accent);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.56;
    root.add(ring);

    // Sculpted side handles
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.12, 0.44, -0.18),
        new THREE.Vector3(side * 1.38, 0.58, -0.12),
        new THREE.Vector3(side * 1.44, 0.68, 0),
        new THREE.Vector3(side * 1.38, 0.58, 0.12),
        new THREE.Vector3(side * 1.12, 0.44, 0.18),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 10, false), palette.accent));
    }

    // Water surface
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.04, 48), palette.water);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.55;
    root.add(water);

    // Floating jasmine & marigold blossoms + 3 floating brass diyas
    const flowerCoords = [
      [-0.38, 0.25, true], [0.42, 0.18, false], [0.1, -0.45, true],
      [-0.52, -0.32, false], [0.55, -0.35, true], [-0.15, 0.58, false],
      [0.25, 0.52, true], [-0.62, 0.08, true],
    ] as const;
    const petalGeo = new THREE.DodecahedronGeometry(0.068, 0);
    for (const [fx, fz, isWhite] of flowerCoords) {
      const blossom = new THREE.Mesh(petalGeo, isWhite ? palette.petalWhite : palette.petalGold);
      blossom.scale.set(1.2, 0.55, 1.2);
      blossom.position.set(fx, 0.565, fz);
      root.add(blossom);
    }

    const diyaCoords = [
      [0, 0],
      [-0.4, -0.12],
      [0.34, 0.34],
    ];
    for (const [dx, dz] of diyaCoords) {
      const diya = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.065, 0.055, 18), palette.primary);
      diya.position.set(dx, 0.565, dz);
      root.add(diya);
      const flame = makeFlameMesh(palette, 0.72);
      flame.position.set(dx, 0.585, dz);
      root.add(flame);
    }
  } else if (preset === 'kalash') {
    // Hand-Hammered Copper Kalash with foot ring, bulbous body, flared neck & fitted domed lid
    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.46, 0.1),
      new THREE.Vector2(0.56, 0.2),
      new THREE.Vector2(0.76, 0.45),
      new THREE.Vector2(0.84, 0.76),
      new THREE.Vector2(0.74, 1.08),
      new THREE.Vector2(0.5, 1.28),
      new THREE.Vector2(0.46, 1.44),
      new THREE.Vector2(0.68, 1.58),
      new THREE.Vector2(0.64, 1.62),
      new THREE.Vector2(0.44, 1.48),
      new THREE.Vector2(0.42, 1.32),
      new THREE.Vector2(0.0, 1.32),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 52), palette.hammered));

    // Neck accent collar ring
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.025, 12, 48), palette.primary);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = 1.31;
    root.add(neckRing);

    // Base foot collar
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.028, 10, 48), palette.accent);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.05;
    root.add(footRing);

    // Fitted domed lid beside the kalash (matching hero photography!)
    const lidGroup = new THREE.Group();
    const lidPts = [
      new THREE.Vector2(0.0, 0.12),
      new THREE.Vector2(0.24, 0.11),
      new THREE.Vector2(0.44, 0.06),
      new THREE.Vector2(0.5, 0.015),
      new THREE.Vector2(0.44, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    lidGroup.add(new THREE.Mesh(new THREE.LatheGeometry(lidPts, 40), palette.hammered));
    const knobPts = [
      new THREE.Vector2(0.0, 0.11),
      new THREE.Vector2(0.07, 0.12),
      new THREE.Vector2(0.05, 0.2),
      new THREE.Vector2(0.11, 0.28),
      new THREE.Vector2(0.08, 0.35),
      new THREE.Vector2(0.0, 0.37),
    ];
    lidGroup.add(new THREE.Mesh(new THREE.LatheGeometry(knobPts, 24), palette.primary));
    lidGroup.position.set(0.95, 0.0, 0.42);
    root.add(lidGroup);
  } else if (preset === 'thali') {
    // Engraved Brass Pooja Thali with diya, Nandi temple bell & twin kumkum/haldi bowls
    const platePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.05, 0.0),
      new THREE.Vector2(1.22, 0.12),
      new THREE.Vector2(1.26, 0.16),
      new THREE.Vector2(1.18, 0.18),
      new THREE.Vector2(1.02, 0.06),
      new THREE.Vector2(0.0, 0.06),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(platePts, 56), palette.engraved));

    // Footed brass diya
    const diyaGroup = new THREE.Group();
    const diyaPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.11, 0.1),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.24, 0.26),
      new THREE.Vector2(0.08, 0.14),
      new THREE.Vector2(0.0, 0.14),
    ];
    diyaGroup.add(new THREE.Mesh(new THREE.LatheGeometry(diyaPts, 28), palette.primary));
    const flame = makeFlameMesh(palette, 0.9);
    flame.position.set(0, 0.24, 0);
    diyaGroup.add(flame);
    diyaGroup.position.set(-0.34, 0.06, -0.22);
    root.add(diyaGroup);

    // Temple bell
    const bellGroup = new THREE.Group();
    const bellPts = [
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.22, 0.14),
      new THREE.Vector2(0.16, 0.34),
      new THREE.Vector2(0.08, 0.44),
      new THREE.Vector2(0.06, 0.72),
      new THREE.Vector2(0.09, 0.8),
      new THREE.Vector2(0.04, 0.88),
      new THREE.Vector2(0.0, 0.92),
    ];
    bellGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bellPts, 32), palette.accent));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 8, 16), palette.primary);
    loop.position.y = 0.94;
    bellGroup.add(loop);
    bellGroup.position.set(0.42, 0.06, -0.2);
    root.add(bellGroup);

    // Kumkum & Haldi katori bowls
    const katoriColors = [0x9e1b1b, 0xd4961a];
    const katoriPositions: [number, number][] = [
      [-0.24, 0.42],
      [0.24, 0.42],
    ];
    katoriPositions.forEach(([kx, kz], i) => {
      const kPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.13, 0.0),
        new THREE.Vector2(0.2, 0.12),
        new THREE.Vector2(0.21, 0.18),
        new THREE.Vector2(0.18, 0.18),
        new THREE.Vector2(0.12, 0.04),
        new THREE.Vector2(0.0, 0.04),
      ];
      const bowl = new THREE.Mesh(new THREE.LatheGeometry(kPts, 28), palette.hammered);
      bowl.position.set(kx, 0.06, kz);
      root.add(bowl);

      const powderMat = new THREE.MeshStandardMaterial({ color: katoriColors[i], roughness: 0.95 });
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 10), powderMat);
      mound.scale.set(1, 0.35, 1);
      mound.position.set(kx, 0.2, kz);
      root.add(mound);
    });
  } else if (preset === 'davara') {
    // South Indian filter coffee davara + tumbler resting on brushed brass serving tray
    const trayPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.06, 0.0),
      new THREE.Vector2(1.16, 0.08),
      new THREE.Vector2(1.14, 0.11),
      new THREE.Vector2(1.02, 0.04),
      new THREE.Vector2(0.0, 0.04),
    ];
    const tray = new THREE.Mesh(new THREE.LatheGeometry(trayPts, 52), palette.accent);
    root.add(tray);

    // Davara saucer bowl
    const davaraPts = [
      new THREE.Vector2(0.0, 0.04),
      new THREE.Vector2(0.4, 0.04),
      new THREE.Vector2(0.46, 0.18),
      new THREE.Vector2(0.5, 0.38),
      new THREE.Vector2(0.66, 0.44),
      new THREE.Vector2(0.64, 0.47),
      new THREE.Vector2(0.47, 0.4),
      new THREE.Vector2(0.4, 0.12),
      new THREE.Vector2(0.0, 0.1),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(davaraPts, 48), palette.primary));

    // Tall ribbed tumbler nested inside davara
    const tumblerPts = [
      new THREE.Vector2(0.0, 0.11),
      new THREE.Vector2(0.28, 0.11),
      new THREE.Vector2(0.32, 0.45),
      new THREE.Vector2(0.38, 0.96),
      new THREE.Vector2(0.51, 1.04),
      new THREE.Vector2(0.49, 1.07),
      new THREE.Vector2(0.35, 0.98),
      new THREE.Vector2(0.28, 0.16),
      new THREE.Vector2(0.0, 0.16),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(tumblerPts, 48), palette.primary));

    // Frothy coffee inside
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1f, roughness: 0.45, metalness: 0.05 });
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), coffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.94;
    root.add(coffee);

    // Small brass coffee scoop resting on tray
    const scoopHandle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.045), palette.accent);
    scoopHandle.position.set(0.66, 0.07, 0.48);
    scoopHandle.rotation.y = -0.5;
    root.add(scoopHandle);
    const scoopCup = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), palette.accent);
    scoopCup.position.set(0.48, 0.14, 0.58);
    root.add(scoopCup);
  } else if (preset === 'deepam') {
    // Tall Panchamuki Standing Kuthu Vilakku
    const basePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.64, 0.0),
      new THREE.Vector2(0.6, 0.08),
      new THREE.Vector2(0.46, 0.16),
      new THREE.Vector2(0.28, 0.28),
      new THREE.Vector2(0.14, 0.44),
      new THREE.Vector2(0.18, 0.54),
      new THREE.Vector2(0.11, 0.66),
      new THREE.Vector2(0.11, 0.92),
      new THREE.Vector2(0.19, 1.02),
      new THREE.Vector2(0.11, 1.12),
      new THREE.Vector2(0.12, 1.48),
      new THREE.Vector2(0.28, 1.56),
      new THREE.Vector2(0.6, 1.72),
      new THREE.Vector2(0.64, 1.78),
      new THREE.Vector2(0.56, 1.8),
      new THREE.Vector2(0.14, 1.66),
      new THREE.Vector2(0.0, 1.66),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(basePts, 48), palette.primary));

    // Top bud finial
    const finialPts = [
      new THREE.Vector2(0.0, 1.66),
      new THREE.Vector2(0.1, 1.72),
      new THREE.Vector2(0.13, 1.86),
      new THREE.Vector2(0.08, 2.02),
      new THREE.Vector2(0.0, 2.2),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(finialPts, 24), palette.accent));

    // 5 radiating spouts + flames
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const flame = makeFlameMesh(palette, 0.85);
      flame.position.set(Math.cos(a) * 0.58, 1.8, Math.sin(a) * 0.58);
      root.add(flame);
      const lip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 10), palette.accent);
      lip.position.set(Math.cos(a) * 0.62, 1.76, Math.sin(a) * 0.62);
      lip.rotation.z = -Math.cos(a) * 1.4;
      lip.rotation.x = Math.sin(a) * 1.4;
      root.add(lip);
    }
  } else if (preset === 'pot') {
    // Heavy-gauge tin-lined Brass Lagan Handi cooking pot
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(0.9, 0.14),
      new THREE.Vector2(1.06, 0.44),
      new THREE.Vector2(1.04, 0.72),
      new THREE.Vector2(0.9, 0.94),
      new THREE.Vector2(1.02, 1.04),
      new THREE.Vector2(0.99, 1.08),
      new THREE.Vector2(0.84, 0.95),
      new THREE.Vector2(0.96, 0.68),
      new THREE.Vector2(0.84, 0.28),
      new THREE.Vector2(0.58, 0.09),
      new THREE.Vector2(0.0, 0.09),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(potPts, 52), palette.hammered));

    // Inner food-grade tin (kalai) liner disc
    const linerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.84, 0.04, 40), palette.liner);
    linerDisc.position.y = 0.84;
    root.add(linerDisc);

    // Forged side handles
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.01, 0.72, -0.24),
        new THREE.Vector3(side * 1.32, 0.78, -0.18),
        new THREE.Vector3(side * 1.36, 0.82, 0),
        new THREE.Vector3(side * 1.32, 0.78, 0.18),
        new THREE.Vector3(side * 1.01, 0.72, 0.24),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.042, 10, false), palette.accent));
    }

    // Domed lid with brass handle bar
    const lidPts = [
      new THREE.Vector2(0.0, 1.24),
      new THREE.Vector2(0.52, 1.2),
      new THREE.Vector2(0.92, 1.09),
      new THREE.Vector2(0.98, 1.06),
      new THREE.Vector2(0.0, 1.06),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(lidPts, 48), palette.primary));
    const archHandle = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 1.2, 0),
      new THREE.Vector3(-0.18, 1.38, 0),
      new THREE.Vector3(0.18, 1.38, 0),
      new THREE.Vector3(0.22, 1.2, 0),
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(archHandle, 18, 0.032, 8, false), palette.accent));
  } else {
    // Temple Dhoop / Incense Stand
    const basePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.54, 0.0),
      new THREE.Vector2(0.5, 0.08),
      new THREE.Vector2(0.22, 0.18),
      new THREE.Vector2(0.18, 0.36),
      new THREE.Vector2(0.58, 0.56),
      new THREE.Vector2(0.62, 0.68),
      new THREE.Vector2(0.55, 0.7),
      new THREE.Vector2(0.46, 0.6),
      new THREE.Vector2(0.0, 0.52),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(basePts, 40), palette.accent));

    // Domed ventilated chamber
    const domePts = [
      new THREE.Vector2(0.52, 0.68),
      new THREE.Vector2(0.5, 0.94),
      new THREE.Vector2(0.36, 1.18),
      new THREE.Vector2(0.14, 1.34),
      new THREE.Vector2(0.06, 1.44),
      new THREE.Vector2(0.12, 1.54),
      new THREE.Vector2(0.0, 1.66),
    ];
    root.add(new THREE.Mesh(new THREE.LatheGeometry(domePts, 36), palette.primary));

    // Glowing ember accent inside
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), palette.flame);
    ember.scale.set(1, 0.4, 1);
    ember.position.y = 0.64;
    root.add(ember);

    // Side ring handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 10, 24), palette.accent);
    handle.position.set(0.68, 0.58, 0);
    root.add(handle);
  }

  groundGroup(root);
  enableShadows(root, castShadows);
  return root;
}
