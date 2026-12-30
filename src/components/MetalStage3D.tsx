import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { MetalFinish, ModelPreset } from '../../shared/types';
import { createMetalTextureSet } from '../three/metalTextures';
import { buildMetalModel, createMetalPalette } from '../three/metalModels';

const PRESET_LABELS: Array<{ id: ModelPreset; label: string }> = [
  { id: 'lamp', label: 'Kamakshi Lamp' },
  { id: 'uruli', label: 'Kansa Uruli' },
  { id: 'kalash', label: 'Copper Kalash' },
  { id: 'thali', label: 'Pooja Thali' },
  { id: 'davara', label: 'Davara Set' },
];

const FINISH_SWATCHES: Array<{ id: MetalFinish; label: string; color: string }> = [
  { id: 'brass', label: 'Brass', color: '#D4A448' },
  { id: 'antique', label: 'Antique', color: '#8F6F37' },
  { id: 'copper', label: 'Copper', color: '#C9744A' },
  { id: 'bronze', label: 'Kansa', color: '#9C824C' },
  { id: 'steel', label: 'Steel', color: '#CFD4DA' },
];

interface MetalStage3DProps {
  preset: ModelPreset;
  finish: MetalFinish;
  onPresetChange?: (preset: ModelPreset) => void;
  onFinishChange?: (finish: MetalFinish) => void;
  fallbackImageUrl?: string;
  showModelSelector?: boolean;
  showFinishSelector?: boolean;
  caption?: string;
  compact?: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function MetalStage3D({
  preset,
  finish,
  onPresetChange,
  onFinishChange,
  fallbackImageUrl,
  showModelSelector = true,
  showFinishSelector = true,
  caption,
  compact = false,
}: MetalStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    holder: THREE.Group;
    textures: ReturnType<typeof createMetalTextureSet>;
    currentPalette: ReturnType<typeof createMetalPalette> | null;
    isSoftwareGl: boolean;
    requestRender: () => void;
    resetCamera: () => void;
  } | null>(null);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(240, rect.width || 640);
    const initH = Math.max(240, rect.height || 480);
    renderer.setSize(initW, initH);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141311);
    scene.fog = new THREE.Fog(0x141311, 7, 17);

    // Procedural studio reflection environment (critical for metallic PBR)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 40);
    camera.position.set(2.9, 2.35, 3.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enablePan = false;
    controls.minDistance = 2.1;
    controls.maxDistance = 7.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.2;
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.06;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.9;

    // 3-point warm/cool museum lighting
    const hemi = new THREE.HemisphereLight(0xcbd6e2, 0x3b3124, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.7);
    keyLight.position.set(3.8, 6.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc8d9f0, 1.35);
    rimLight.position.set(-4.2, 3.4, -3.5);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xffcb8c, 0.65);
    warmFill.position.set(-2.5, 1.5, 3.2);
    scene.add(warmFill);

    // Procedural textures & grounded basalt pedestal
    const textures = createMetalTextureSet(renderer.capabilities.getMaxAnisotropy());

    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x171512,
      roughness: 0.92,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.34;
    floor.receiveShadow = true;
    scene.add(floor);

    const pedestalGeo = new THREE.CylinderGeometry(1.62, 1.72, 0.34, 64);
    const pedestalMat = new THREE.MeshStandardMaterial({
      map: textures.pedestalColor,
      roughnessMap: textures.pedestalRoughness,
      roughness: 0.88,
      metalness: 0.12,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.17;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    // Hairline brass inlay rim around pedestal
    const rimGeo = new THREE.TorusGeometry(1.62, 0.014, 10, 84);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb58434,
      metalness: 0.92,
      roughness: 0.28,
    });
    const inlay = new THREE.Mesh(rimGeo, rimMat);
    inlay.rotation.x = Math.PI / 2;
    inlay.position.y = -0.004;
    scene.add(inlay);

    // Soft radial contact shadow plane just above pedestal top
    const contactMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.005;
    scene.add(contactPlane);

    const holder = new THREE.Group();
    scene.add(holder);

    // Paced rendering (on-demand for software WebGL, smooth RAF for GPU)
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let cameraGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastTime = performance.now();

    function drawFrame() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (cameraGoal) {
        if (isSoftwareGl || prefersReducedMotion) {
          camera.position.copy(cameraGoal.pos);
          controls.target.copy(cameraGoal.target);
          cameraGoal = null;
        } else {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraGoal.pos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraGoal.pos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraGoal.pos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraGoal.target.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraGoal.target.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraGoal.target.z, lambda, dt);
          if (
            camera.position.distanceTo(cameraGoal.pos) < 0.02 &&
            controls.target.distanceTo(cameraGoal.target) < 0.02
          ) {
            cameraGoal = null;
          }
        }
      }

      // Gentle flame shimmer on GPU
      if (!isSoftwareGl && !prefersReducedMotion) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.08 + Math.cos(now * 0.015) * 0.04;
        holder.traverse((obj) => {
          if (obj.userData.isFlame) {
            obj.scale.y = pulse;
          }
        });
      }

      controls.update();
      renderer.render(scene, camera);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        drawFrame();
        const done = () => {
          renderBusy = false;
          if (renderDirty || cameraGoal) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('start', () => {
      cameraGoal = null;
      controls.autoRotate = false;
    });
    controls.addEventListener('change', () => {
      if (isSoftwareGl) requestRender();
    });

    // Continuous smooth loop only on GPU hardware
    function gpuLoop() {
      if (disposed || isSoftwareGl) return;
      drawFrame();
      frameId = requestAnimationFrame(gpuLoop);
    }

    const resetCamera = () => {
      cameraGoal = {
        pos: new THREE.Vector3(2.9, 2.35, 3.85),
        target: new THREE.Vector3(0, 0.85, 0),
      };
      if (!isSoftwareGl && !prefersReducedMotion) {
        controls.autoRotate = true;
      }
      requestRender();
    };

    sceneRef.current = {
      scene,
      camera,
      controls,
      holder,
      textures,
      currentPalette: null,
      isSoftwareGl,
      requestRender,
      resetCamera,
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      gpuLoop();
    } else {
      requestRender();
    }

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      textures.dispose();
      envTarget.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      contactPlane.geometry.dispose();
      contactMat.dispose();
      if (sceneRef.current?.currentPalette) {
        sceneRef.current.currentPalette.dispose();
      }
      renderer.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Swap procedural 3D model and finish whenever preset/finish changes
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;

    while (ctx.holder.children.length > 0) {
      const child = ctx.holder.children[0];
      ctx.holder.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    }
    if (ctx.currentPalette) {
      ctx.currentPalette.dispose();
    }

    const palette = createMetalPalette(finish, ctx.textures, ctx.isSoftwareGl);
    ctx.currentPalette = palette;

    const model = buildMetalModel(preset, palette, !ctx.isSoftwareGl);

    // Normalize model scale so every vessel fits harmoniously on the pedestal
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const targetMax = preset === 'uruli' || preset === 'thali' ? 2.45 : preset === 'deepam' ? 2.35 : 2.1;
    const scale = targetMax / maxDim;
    model.scale.setScalar(scale);

    // Re-ground cleanly at y = 0 after scaling
    model.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    model.position.y -= scaledBox.min.y;
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    model.position.x -= center.x;
    model.position.z -= center.z;

    // Update orbit target to middle of vessel height
    const midY = Math.max(0.45, (scaledBox.max.y - scaledBox.min.y) * 0.48);
    ctx.controls.target.set(0, midY, 0);

    ctx.holder.add(model);
    ctx.requestRender();
  }, [preset, finish]);

  const activeFinishLabel = FINISH_SWATCHES.find((f) => f.id === finish)?.label || finish;
  const activePresetLabel = PRESET_LABELS.find((p) => p.id === preset)?.label || preset;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#141311] select-none">
      {webglError ? (
        <div className="flex h-full w-full items-center justify-center bg-[#141311] p-6">
          {fallbackImageUrl ? (
            <img
              src={fallbackImageUrl}
              alt={`${activePresetLabel} in ${activeFinishLabel}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-center text-sm text-[#D6CFC2]">
              Interactive 3D view unavailable on this browser. Browse our studio photographs below.
            </div>
          )}
        </div>
      ) : (
        <div
          ref={mountRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label={`Interactive 3D model of ${activePresetLabel} in ${activeFinishLabel} finish. Drag to rotate, scroll to zoom.`}
        />
      )}

      {/* Subtle top-left spec text (no pills, no side clutter) */}
      <div className="pointer-events-none absolute top-4 left-5 right-5 flex items-center justify-between gap-4">
        <div className="text-xs tracking-wide text-[#E6E0D6]/85">
          {caption || `${activePresetLabel} · ${activeFinishLabel} finish`}
        </div>
        <button
          type="button"
          onClick={() => sceneRef.current?.resetCamera()}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-sm border border-[#E6E0D6]/20 bg-[#141311]/90 px-2.5 py-1.5 text-xs text-[#E6E0D6] transition-colors hover:border-[#B58434] hover:text-white whitespace-nowrap shrink-0"
          title="Reset camera view"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Collapsible bottom control dock (solid rgba surface, no backdrop-filter over WebGL) */}
      {(showModelSelector || showFinishSelector) && (
        <div
          className={`absolute left-1/2 z-10 w-[min(94%,740px)] -translate-x-1/2 transition-transform duration-200 ${
            compact ? 'bottom-3' : 'bottom-4'
          } ${dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-26px)]'}`}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-t-sm border border-b-0 border-[#3A352D] bg-[#181613]/95 px-3 py-1 text-[11px] font-medium text-[#D8D1C5] transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              {dockOpen ? 'Hide Controls' : 'Show Controls'}
            </button>
          </div>

          <div className="border border-[#3A352D] bg-[#181613]/95 px-4 py-3 text-[#EFECE6]">
            {showModelSelector && onPresetChange && (
              <div className="flex flex-wrap items-center justify-center gap-1 border-b border-[#2D2923] pb-2.5">
                {PRESET_LABELS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPresetChange(item.id)}
                    className={`rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      preset === item.id
                        ? 'bg-[#B58434] text-[#141311]'
                        : 'text-[#C8C0B2] hover:bg-[#26231E] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {showFinishSelector && onFinishChange && (
              <div
                className={`flex flex-wrap items-center justify-center gap-3 ${
                  showModelSelector && onPresetChange ? 'pt-2.5' : ''
                }`}
              >
                <span className="text-[11px] text-[#9E9587]">Finish</span>
                <div className="flex items-center gap-2">
                  {FINISH_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => onFinishChange(sw.id)}
                      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                        finish === sw.id
                          ? 'border-[#B58434] bg-[#28241E] text-white'
                          : 'border-[#332E27] text-[#C8C0B2] hover:border-[#635847]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                        style={{ backgroundColor: sw.color }}
                        aria-hidden="true"
                      />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
