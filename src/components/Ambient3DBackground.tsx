import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Full-viewport interactive 3D background tuned to stay bold, bright, and
 * framed inside BOTH narrow mobile screens (portrait) and wide desktops.
 * Features a receding golden 3D perspective floor grid, sculpted rotating
 * metallic astrolabe rings, torus knot, faceted brass/copper crystals,
 * glowing ember particles, continuous gentle camera sway, scroll depth parallax,
 * and pointer tracking.
 */
export function Ambient3DBackground() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const getSize = () => ({
      w: window.innerWidth || 1280,
      h: window.innerHeight || 720,
    });
    let { w: width, h: height } = getSize();

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x0d0d13, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0d0d13, 0.028);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 120);
    camera.position.set(0, 1.4, 15);

    // Rich studio lighting for unmistakable metallic 3D shading
    const hemi = new THREE.HemisphereLight(0xffe7b8, 0x1a1524, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe09c, 3.2);
    keyLight.position.set(7, 11, 12);
    scene.add(keyLight);

    const copperRim = new THREE.DirectionalLight(0xd97d48, 2.1);
    copperRim.position.set(-9, 3, -4);
    scene.add(copperRim);

    const coolBack = new THREE.DirectionalLight(0x6b7fd7, 0.95);
    coolBack.position.set(0, -6, -12);
    scene.add(coolBack);

    const heroPoint = new THREE.PointLight(0xffcf6e, 14, 32);
    heroPoint.position.set(0, 2.5, 4);
    scene.add(heroPoint);

    // Shared high-contrast metallic materials
    const goldSolid = new THREE.MeshStandardMaterial({
      color: 0xe2b354,
      emissive: 0x3b2808,
      emissiveIntensity: 0.45,
      metalness: 0.92,
      roughness: 0.22,
      flatShading: true,
    });

    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xf0c96f,
      emissive: 0x3a2605,
      emissiveIntensity: 0.4,
      metalness: 0.9,
      roughness: 0.2,
    });

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xcf7c4a,
      emissive: 0x2f1508,
      emissiveIntensity: 0.4,
      metalness: 0.88,
      roughness: 0.26,
      flatShading: true,
    });

    const bronzeWire = new THREE.MeshBasicMaterial({
      color: 0xe3ba68,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });

    const darkFacet = new THREE.MeshStandardMaterial({
      color: 0x2a2a38,
      emissive: 0x101018,
      metalness: 0.78,
      roughness: 0.24,
      flatShading: true,
    });

    const geometries: THREE.BufferGeometry[] = [];
    const reg = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };

    // 1. RECEDING 3D GOLD PERSPECTIVE GRID FLOOR (classic unmistakable 3D spatial depth!)
    const gridHelper = new THREE.GridHelper(64, 36, 0xd4a84f, 0x3f3322);
    gridHelper.position.set(0, -6.5, -8);
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.34;
    });
    scene.add(gridHelper);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // 2. HERO CENTERPIECE: Sculpted 3D Golden Astrolabe (ALWAYS centered inside mobile & desktop view!)
    const astrolabe = new THREE.Group();
    const outerRing = new THREE.Mesh(reg(new THREE.TorusGeometry(4.4, 0.08, 16, 80)), goldRingMat);
    const midRing = new THREE.Mesh(reg(new THREE.TorusGeometry(3.35, 0.075, 16, 72)), copperMat);
    midRing.rotation.x = Math.PI / 2.6;
    const innerRing = new THREE.Mesh(reg(new THREE.TorusGeometry(2.35, 0.06, 14, 60)), goldRingMat);
    innerRing.rotation.y = Math.PI / 3;
    const knotCore = new THREE.Mesh(reg(new THREE.TorusKnotGeometry(1.15, 0.24, 96, 12)), goldSolid);
    const wireHalo = new THREE.Mesh(reg(new THREE.IcosahedronGeometry(5.1, 1)), bronzeWire);
    astrolabe.add(outerRing, midRing, innerRing, knotCore, wireHalo);
    astrolabe.position.set(0, 1.0, -3.8);
    worldGroup.add(astrolabe);

    // 3. Aspect-aware side sculptural shapes (automatically brought closer on mobile portrait!)
    interface FloatPiece {
      obj: THREE.Object3D;
      xFactor: number; // fraction of visible half-width
      baseY: number;
      z: number;
      rot: [number, number, number];
      amp: number;
      speed: number;
      phase: number;
      scrollY: number;
    }

    const pieces: FloatPiece[] = [];
    const addPiece = (
      obj: THREE.Object3D,
      xFactor: number,
      baseY: number,
      z: number,
      rot: [number, number, number],
      amp = 0.7,
      speed = 0.85,
      scrollY = 2.4,
    ) => {
      worldGroup.add(obj);
      pieces.push({
        obj,
        xFactor,
        baseY,
        z,
        rot,
        amp,
        speed,
        phase: Math.random() * Math.PI * 2,
        scrollY,
      });
    };

    // Upper-left faceted gold octahedron + wire shell
    const crystal1 = new THREE.Group();
    crystal1.add(
      new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.95, 0)), darkFacet),
      new THREE.Mesh(reg(new THREE.OctahedronGeometry(1.22, 0)), bronzeWire),
    );
    addPiece(crystal1, -0.78, 4.4, -1.5, [0.009, 0.012, 0.005], 0.55, 0.9, -2.8);

    // Upper-right copper dodecahedron
    const crystal2 = new THREE.Mesh(reg(new THREE.DodecahedronGeometry(0.9, 0)), copperMat);
    addPiece(crystal2, 0.8, 3.6, -2.2, [-0.008, 0.013, 0.006], 0.65, 0.8, 3.1);

    // Mid-right golden stacked diamond
    const crystal3 = new THREE.Mesh(reg(new THREE.OctahedronGeometry(1.1, 0)), goldSolid);
    addPiece(crystal3, 0.85, -1.4, -1.2, [0.007, -0.011, 0.004], 0.7, 0.95, -2.2);

    // Mid-left copper torus ring
    const miniTorus = new THREE.Mesh(reg(new THREE.TorusGeometry(0.95, 0.16, 14, 36)), copperMat);
    addPiece(miniTorus, -0.82, -1.6, -1.8, [0.012, 0.008, -0.005], 0.6, 1.0, 2.8);

    // Lower-left glowing brass octahedron
    const crystal4 = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.72, 0)), goldSolid);
    addPiece(crystal4, -0.58, -4.6, 0.2, [0.014, 0.01, 0.007], 0.5, 1.15, -3.4);

    // Lower-right dark faceted icosahedron with gold wireframe
    const crystal5 = new THREE.Group();
    crystal5.add(
      new THREE.Mesh(reg(new THREE.IcosahedronGeometry(0.85, 0)), darkFacet),
      new THREE.Mesh(reg(new THREE.IcosahedronGeometry(1.06, 0)), bronzeWire),
    );
    addPiece(crystal5, 0.62, -4.5, -0.4, [-0.01, 0.012, -0.006], 0.55, 0.85, 3.0);

    // 4. Small orbiting golden gem satellites right around the centerpiece
    const satGeo = reg(new THREE.OctahedronGeometry(0.26, 0));
    const satCount = 10;
    for (let i = 0; i < satCount; i++) {
      const m = new THREE.Mesh(satGeo, i % 2 === 0 ? goldRingMat : copperMat);
      const angle = (i / satCount) * Math.PI * 2;
      const radius = 5.4 + (i % 2) * 0.9;
      m.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      astrolabe.add(m);
    }

    // 5. Shimmering warm gold 3D ember dust field
    const particleCount = 300;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 30;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 24;
      pPositions[i * 3 + 2] = -14 + Math.random() * 20;
      pSpeeds[i] = 0.012 + Math.random() * 0.022;
    }
    const pGeo = reg(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xf0c96f,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Layout helper so everything stays boldly inside BOTH phone & desktop screens
    const updateLayout = () => {
      const aspect = width / Math.max(1, height);
      const isNarrow = aspect < 0.85;
      astrolabe.scale.setScalar(isNarrow ? 0.68 : 1.0);
      astrolabe.position.y = isNarrow ? 1.4 : 0.8;

      const vFov = THREE.MathUtils.degToRad(camera.fov);
      for (const p of pieces) {
        const dist = Math.abs(camera.position.z - p.z);
        const visHalfW = Math.tan(vFov / 2) * dist * aspect;
        p.obj.position.x = p.xFactor * Math.min(visHalfW * 0.92, 9.5);
        p.obj.scale.setScalar(isNarrow ? 0.72 : 1.0);
      }
    };
    updateLayout();

    // Pointer + Scroll tracking
    const targetPointer = { x: 0, y: 0 };
    const currentPointer = { x: 0, y: 0 };
    let scrollProgress = 0;

    const onPointerMove = (e: PointerEvent) => {
      targetPointer.x = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      targetPointer.y = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
    };

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const onResize = () => {
      const sz = getSize();
      width = sz.w;
      height = sz.h;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      updateLayout();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    onScroll();

    renderer.render(scene, camera);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();

      currentPointer.x += (targetPointer.x - currentPointer.x) * 0.05;
      currentPointer.y += (targetPointer.y - currentPointer.y) * 0.05;

      // Gentle autonomous 3D camera sway so mobile feels vividly 3D even without mouse hover
      const autoX = Math.sin(t * 0.38) * 1.15;
      const autoY = Math.cos(t * 0.27) * 0.55;
      camera.position.x = autoX + currentPointer.x * 1.6;
      camera.position.y = 1.3 + autoY - currentPointer.y * 0.9 - scrollProgress * 1.8;
      camera.lookAt(0, 0 - scrollProgress * 0.8, -3.5);

      // Animate sculpted golden astrolabe
      outerRing.rotation.x = t * 0.26 + scrollProgress * 1.6;
      outerRing.rotation.y = t * 0.34;
      midRing.rotation.y = -t * 0.42 - scrollProgress * 1.2;
      midRing.rotation.z = t * 0.18;
      innerRing.rotation.x = -t * 0.5;
      innerRing.rotation.z = t * 0.35;
      knotCore.rotation.x = t * 0.45;
      knotCore.rotation.y = t * 0.62;
      wireHalo.rotation.y = -t * 0.12;
      wireHalo.rotation.x = t * 0.08;
      astrolabe.rotation.z = Math.sin(t * 0.3) * 0.15;

      // Move grid gently forward like traveling through 3D space
      gridHelper.position.z = -8 + ((t * 1.1 + scrollProgress * 8) % 1.77);

      // Float & tumble surrounding faceted crystals
      for (const p of pieces) {
        p.obj.rotation.x += p.rot[0];
        p.obj.rotation.y += p.rot[1];
        p.obj.rotation.z += p.rot[2];
        p.obj.position.y =
          p.baseY + Math.sin(t * p.speed + p.phase) * p.amp + (scrollProgress - 0.5) * p.scrollY;
      }

      heroPoint.position.x = Math.sin(t * 0.7) * 5.5;
      heroPoint.position.y = 2.0 + Math.cos(t * 0.55) * 3.0;

      // Drift shimmering gold embers upward
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + pSpeeds[i];
        if (y > 12) y = -12;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      geometries.forEach((g) => g.dispose());
      goldSolid.dispose();
      goldRingMat.dispose();
      copperMat.dispose();
      bronzeWire.dispose();
      darkFacet.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0D0D13]"
      aria-hidden="true"
    >
      {!webglFailed ? (
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      ) : (
        /* Bold CSS 3D fallback (perspective grid + rotating gold rings + floating prism) */
        <div className="gm-perspective absolute inset-0 overflow-hidden bg-[#0D0D13]">
          <div className="gm-grid-floor-3d" />
          <div className="gm-orb-ring absolute top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full border-2 border-[#D4A84F]/55 shadow-[0_0_40px_rgba(212,168,79,0.2)]" />
          <div className="gm-orb-ring-rev absolute top-28 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full border-2 border-[#CF7C4A]/50" />
          <div className="gm-float-3d absolute top-36 right-6 h-16 w-16 border-2 border-[#E3BA68]/60 bg-[#D4A84F]/15" />
          <div className="gm-float-3d-slow absolute bottom-28 left-6 h-20 w-20 rotate-45 border-2 border-[#CF7C4A]/55 bg-[#CF7C4A]/10" />
        </div>
      )}

      {/* Subtle warm radial spotlight glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 22%, rgba(226,179,84,0.14) 0%, rgba(13,13,19,0.08) 46%, rgba(13,13,19,0.52) 100%)',
        }}
      />
    </div>
  );
}
