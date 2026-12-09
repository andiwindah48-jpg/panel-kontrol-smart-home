import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  RotateCcw,
  Wind,
} from 'lucide-react';
import { buildRoomScene, type TwinDeviceId, type TwinSceneHandles } from './digital-twin/buildRoomScene';
import type { LampPowerState } from '../types/mqtt';

interface DigitalTwinRoomProps {
  lamp1On: boolean;
  lamp2On: boolean;
  acOn: boolean;
  acSwing: boolean;
  temperature: number | null;
  connected: boolean;
  onToggleLamp: (lampId: 'lampu1' | 'lampu2', nextCommand: LampPowerState) => void;
  onToggleAc: () => void;
  onToggleAcSwing: () => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(6.8, 5.4, 6.8);
const DEFAULT_CAM_TARGET = new THREE.Vector3(-0.35, 0.85, -0.05);
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function DigitalTwinRoom({
  lamp1On,
  lamp2On,
  acOn,
  acSwing,
  temperature,
  connected,
  onToggleLamp,
  onToggleAc,
  onToggleAcSwing,
}: DigitalTwinRoomProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<TwinSceneHandles | null>(null);

  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [hoveredDevice, setHoveredDevice] = useState<TwinDeviceId | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const stateRef = useRef({
    lamp1On,
    lamp2On,
    acOn,
    acSwing,
    temperature,
    connected,
  });
  stateRef.current = {
    lamp1On,
    lamp2On,
    acOn,
    acSwing,
    temperature,
    connected,
  };

  const toggleLampRef = useRef(onToggleLamp);
  toggleLampRef.current = onToggleLamp;

  const toggleAcRef = useRef(onToggleAc);
  toggleAcRef.current = onToggleAc;

  const resetCamRequestedRef = useRef(false);
  const lamp1PulseRef = useRef(0);
  const prevLamp1Ref = useRef(lamp1On);

  useEffect(() => {
    if (prevLamp1Ref.current !== lamp1On) {
      lamp1PulseRef.current = 0.04;
      prevLamp1Ref.current = lamp1On;
    }
  }, [lamp1On]);

  useEffect(() => {
    handlesRef.current?.updateAcDisplay(acOn, temperature);
  }, [acOn, temperature]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initWidth = Math.max(container.clientWidth, 300);
    const initHeight = Math.max(container.clientHeight, 320);
    renderer.setSize(initWidth, initHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const darkBgColor = new THREE.Color(0x1e293b);
    const litBgColor = new THREE.Color(0xeae3da);
    const bgColor = new THREE.Color(0x1e293b);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x1e293b, 0.022);
    scene.environmentIntensity = 0.16;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(33, initWidth / initHeight, 0.1, 60);
    camera.position.copy(DEFAULT_CAM_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 4.8;
    controls.maxDistance = 15;
    controls.update();

    controls.addEventListener('start', () => {
      resetCamRequestedRef.current = false;
    });

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const roomHandles = buildRoomScene(maxAnisotropy);
    handlesRef.current = roomHandles;
    scene.add(roomHandles.rootGroup);
    roomHandles.updateAcDisplay(stateRef.current.acOn, stateRef.current.temperature);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const pickDevice = (clientX: number, clientY: number): TwinDeviceId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(roomHandles.clickables, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.deviceId as TwinDeviceId) ?? null;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      const hit = pickDevice(e.clientX, e.clientY);
      if (!hit) return;

      if (hit === 'ac') {
        toggleAcRef.current();
      } else if (hit === 'lampu1' && stateRef.current.connected) {
        toggleLampRef.current('lampu1', stateRef.current.lamp1On ? 'OFF' : 'ON');
      } else if (hit === 'lampu2' && stateRef.current.connected) {
        toggleLampRef.current('lampu2', stateRef.current.lamp2On ? 'OFF' : 'ON');
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      const hit = pickDevice(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      setHoveredDevice(hit);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    const handleContextRestored = () => {
      setWebglFallback(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let lamp1Anim = stateRef.current.lamp1On ? 1 : 0;
    let lamp2Anim = stateRef.current.lamp2On ? 1 : 0;
    let acOpenAnim = stateRef.current.acOn ? 1 : 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;

      const s = stateRef.current;

      // 1. Smoothly damp Lampu 1 (Tall Corner Floor Lamp)
      lamp1Anim = THREE.MathUtils.damp(lamp1Anim, s.lamp1On ? 1 : 0, 7, dt);
      roomHandles.lamp1Point.intensity = lamp1Anim * 18;
      roomHandles.lamp1Spot.intensity = lamp1Anim * 16;
      roomHandles.lamp1ShadeMat.emissiveIntensity = lamp1Anim * 0.95;
      roomHandles.lamp1BulbMat.emissiveIntensity = lamp1Anim * 3.0;

      lamp1PulseRef.current = THREE.MathUtils.damp(lamp1PulseRef.current, 0, 10, dt);
      roomHandles.lamp1Group.scale.setScalar(1 + lamp1PulseRef.current);

      // 2. Smoothly damp Lampu 2 (Console Table Lamp)
      lamp2Anim = THREE.MathUtils.damp(lamp2Anim, s.lamp2On ? 1 : 0, 7, dt);
      roomHandles.lamp2Point.intensity = lamp2Anim * 14;
      roomHandles.lamp2Spot.intensity = lamp2Anim * 12;
      roomHandles.lamp2ShadeMat.emissiveIntensity = lamp2Anim * 0.95;
      roomHandles.lamp2BulbMat.emissiveIntensity = lamp2Anim * 2.8;

      // Room darkness vs illumination: when lamps are OFF, room darkens authentically
      const roomIllum = Math.min(1, lamp1Anim * 0.65 + lamp2Anim * 0.65);
      roomHandles.hemiLight.intensity = 0.14 + roomIllum * 0.44;
      roomHandles.sunLight.intensity = 0.22 + roomIllum * 0.48;
      roomHandles.rimLight.intensity = 0.08 + roomIllum * 0.24;
      scene.environmentIntensity = 0.15 + roomIllum * 0.55;

      bgColor.copy(darkBgColor).lerp(litBgColor, roomIllum * 0.85);
      scene.background = bgColor;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgColor);
      }

      // 3. Smoothly damp Split AC Louver (rotates around X on back-right wall facing +Z) & Airflow
      acOpenAnim = THREE.MathUtils.damp(acOpenAnim, s.acOn ? 1 : 0, 5.5, dt);
      const swingAngle = s.acSwing
        ? -(0.65 + Math.sin(elapsed * 1.65) * 0.32)
        : -0.72;
      roomHandles.acLouverPivot.rotation.x = acOpenAnim * swingAngle;

      if (acOpenAnim > 0.02) {
        roomHandles.acAirflowGroup.visible = true;
        roomHandles.acAirMat.opacity = acOpenAnim * 0.42;
        for (const strip of roomHandles.acAirStrips) {
          const phase = strip.userData.phase as number;
          const baseX = strip.userData.baseX as number;
          const progress = (elapsed * 0.9 + phase) % 1;
          const swingShift = s.acSwing ? Math.sin(elapsed * 1.65) * 0.14 : 0;
          strip.position.x = baseX;
          strip.position.y = -0.06 - progress * (0.52 - swingShift * 0.4);
          strip.position.z = 0.16 + progress * (0.72 + swingShift);
          const fade = Math.sin(progress * Math.PI);
          strip.scale.setScalar(0.75 + fade * 0.35);
        }
      } else {
        roomHandles.acAirflowGroup.visible = false;
      }

      // 4. Smooth Camera Reset
      if (resetCamRequestedRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, DEFAULT_CAM_POS.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, DEFAULT_CAM_POS.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, DEFAULT_CAM_POS.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_CAM_TARGET.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_CAM_TARGET.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_CAM_TARGET.z, 6, dt);
        if (
          camera.position.distanceTo(DEFAULT_CAM_POS) < 0.02 &&
          controls.target.distanceTo(DEFAULT_CAM_TARGET) < 0.02
        ) {
          resetCamRequestedRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      roomHandles.dispose();
      envTex.dispose();
      renderer.dispose();
      handlesRef.current = null;
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const hoveredLabel =
    hoveredDevice === 'lampu1'
      ? `Klik untuk ${lamp1On ? 'matikan' : 'nyalakan'} Lampu 1 (Lampu Lantai)`
      : hoveredDevice === 'lampu2'
        ? `Klik untuk ${lamp2On ? 'matikan' : 'nyalakan'} Lampu 2 (Lampu Meja)`
        : hoveredDevice === 'ac'
          ? `Klik untuk ${acOn ? 'matikan' : 'nyalakan'} AC`
          : null;

  return (
    <section
      aria-label="Digital Twin 3D Ruangan Smart Home"
      className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-[#1E293B]"
    >
      {/* Minimal Top-Left Title & Hint */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="rounded-lg border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-xs">
          <div className="text-xs font-semibold text-slate-900">
            Digital Twin 3D · Ruang Tamu Minimalis
          </div>
          <div className="text-[11px] text-slate-500">
            {hoveredLabel ?? 'Seret untuk memutar · Klik lampu atau AC di 3D'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCamRequestedRef.current = true;
          }}
          title="Reset sudut pandang isometrik"
          className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Kamera</span>
        </button>
      </div>

      {/* Dedicated WebGL Mount Container or Graceful Fallback */}
      {webglFallback ? (
        <div className="flex h-[480px] sm:h-[580px] w-full flex-col items-center justify-center bg-[#F4EDE4] p-6">
          <img
            src="/assets/aistudio/watermarked_img_2633109184148795271_0ee1f4ee.jpg"
            alt="Pratinjau ruang tamu minimalis dengan balkon"
            referrerPolicy="no-referrer"
            className="max-h-96 w-auto rounded-lg object-contain"
          />
          <p className="mt-3 text-xs text-slate-600">
            Mode pratinjau statis aktif (konteks WebGL tidak tersedia).
          </p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className="h-[480px] sm:h-[580px] w-full outline-none"
        />
      )}

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex w-[calc(100%-24px)] max-w-[600px] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setHudCollapsed((prev) => !prev)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-slate-900 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tampilkan Kontrol 3D</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sembunyikan Kontrol</span>
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm">
            {/* Lampu 1 & 2 Quick Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!connected}
                onClick={() => onToggleLamp('lampu1', lamp1On ? 'OFF' : 'ON')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  lamp1On
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lampu 1: {lamp1On ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                disabled={!connected}
                onClick={() => onToggleLamp('lampu2', lamp2On ? 'OFF' : 'ON')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  lamp2On
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lampu 2: {lamp2On ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* AC Power & Louver Swing Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAc}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  acOn
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Wind className="h-3.5 w-3.5" aria-hidden="true" />
                <span>AC: {acOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                disabled={!acOn}
                onClick={onToggleAcSwing}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  acOn && acSwing
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>Swing: {acSwing ? 'Aktif' : 'Diam'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
