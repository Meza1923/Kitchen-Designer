import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Maximize } from 'lucide-react';
import type { ProjectData } from '../types';
import { buildKitchen, disposeTree, type PickedPart, type WallMeta } from '../lib/scene3d';
import type { Area } from '../lib/colours';
import { t } from '../lib/i18n';

interface Props {
  data: ProjectData;
  selectedId: string | null;
  /**
   * Called with the clicked item, or null when clicking anything else. `extra` tells which front of it was hit, or
   * which painted area (countertop, floor) when no item was (#24).
   */
  onPick: (runId: string | null, itemId: string | null, extra?: { part?: number; area?: Area }) => void;
  /** The front picked in the Colours mode, outlined (#24). */
  picked?: PickedPart | null;
  /** Replaces the help line at the bottom. */
  hint?: string;
  /**
   * The Colours mode's realistic look (#25): no outlines or grid, warm light, tone mapping and soft contact shadows
   * (ambient occlusion). The Structure 3D view keeps the clean outlined look (decision 10).
   */
  realistic?: boolean;
}

// Light levels (#25), tuned in the browser so a front facing the camera renders within a few steps of its swatch.
const SKY_INTENSITY = 2.35;
const SUN_INTENSITY = 1.25;
const SUN_ELEVATION = (50 * Math.PI) / 180;
const SUN_SIDE = (-20 * Math.PI) / 180; // towards the room, away from the wall nearest the camera

// The LED strips under the wall cabinets are rectangular area lights.
let areaLightsReady = false;

/** Orbit-only shaded 3D view of the whole kitchen. */
export default function Scene3D({ data, selectedId, onPick, picked = null, hint, realistic = false }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const ctx = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    model: THREE.Group | null;
    envMap: THREE.Texture;
    resetView: () => void;
    setLook: (realistic: boolean) => void;
    /** Asks for one redraw: the view draws only when something changed (#26). */
    invalidate: () => void;
  } | null>(null);
  const realisticRef = useRef(realistic);
  realisticRef.current = realistic;
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const dataRef = useRef(data);
  dataRef.current = data;
  const roomKey = `${data.room.widthCm}:${data.room.depthCm}:${data.room.heightCm}`;

  // One-time renderer / camera / controls setup.
  useEffect(() => {
    const wrap = wrapRef.current!;
    // Draw-on-demand state (#26, see invalidate below); declared first because setup already asks for frames.
    const toCam = new THREE.Vector3();
    let frame = 0;
    let dirty = true;
    const drawnPos = new THREE.Vector3(Infinity, 0, 0);
    const drawnQuat = new THREE.Quaternion();
    if (!areaLightsReady) {
      RectAreaLightUniformsLib.init();
      areaLightsReady = true;
    }
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    // Neutral white light, balanced so a front facing the camera shows its swatch colour (measured against the colour
    // menu; a warm tint or tone mapping shifted every colour). The sun follows the camera (see placeSun).
    const sky = new THREE.HemisphereLight(0xffffff, 0xeeeeee, SKY_INTENSITY);
    scene.add(sky);
    const sun = new THREE.DirectionalLight(0xffffff, SUN_INTENSITY);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);

    // Soft studio reflections for metallic appliances (applied per material, so cabinets keep their look).
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envMap = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, 1, 5, 20000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.03; // never below the floor
    controls.minDistance = 60;
    controls.maxDistance = 3000;

    const resetView = () => {
      const { widthCm: W, depthCm: D, heightCm: H } = dataRef.current.room;
      controls.target.set(W / 2, 90, D / 2);
      camera.position.set(W * 0.85, H * 1.25, D * 1.9);
      controls.update();
      const s = Math.max(W, D);
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: s * 6 + H * 4 });
      sun.shadow.camera.updateProjectionMatrix();
      invalidate();
    };

    // The sun shines from above and a little to the side of the camera, so whatever wall you look at is lit the same
    // way and its colours read true (a fixed sun left the walls facing away from it ~30% too dark).
    const toSun = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const placeSun = () => {
      const { widthCm: W, depthCm: D, heightCm: H } = dataRef.current.room;
      const dist = Math.max(W, D, H) * 2;
      toSun.copy(camera.position).sub(controls.target).setY(0);
      if (toSun.lengthSq() < 1) toSun.set(0, 0, 1);
      toSun.normalize().applyAxisAngle(up, SUN_SIDE);
      sun.position.copy(controls.target).addScaledVector(toSun, dist * Math.cos(SUN_ELEVATION));
      sun.position.y = controls.target.y + dist * Math.sin(SUN_ELEVATION);
      sun.target.position.copy(controls.target);
    };

    // Realistic look: rendered through a composer with ambient occlusion (soft shadows in corners and under the wall
    // cabinets). No tone mapping, so the colours stay those of the menu. A multisampled target keeps the edges smooth.
    const target = new THREE.WebGLRenderTarget(800, 600, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, 800, 600);
    gtao.updateGtaoMaterial({ radius: 25, thickness: 8, distanceFallOff: 1, scale: 1.2 }); // the model is in cm
    gtao.blendIntensity = 0.9;
    composer.addPass(gtao);
    composer.addPass(new OutputPass());

    const setLook = (real: boolean) => {
      scene.background = new THREE.Color(real ? 0xece7df : 0xf8fafc);
      invalidate();
    };

    const resize = () => {
      const w = wrap.clientWidth || 800;
      const h = wrap.clientHeight || 600;
      renderer.setSize(w, h);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      invalidate();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    // Draw on demand (#26): nothing is drawn while the view is idle. A frame is asked for by invalidate() — the camera
    // moving or gliding to a stop (OrbitControls' 'change'), a resize, a new model, the look switching — and drawn on
    // the next animation frame. Everything that depends on the camera (the sun, hidden walls) is updated per draw.
    function draw() {
      drawnPos.copy(camera.position);
      drawnQuat.copy(camera.quaternion);
      placeSun();
      // Hide walls that stand between the camera and the room (dollhouse view).
      ctx.current?.model?.children.forEach((child) => {
        const meta = child.userData.wall as WallMeta | undefined;
        if (meta) child.visible = toCam.copy(camera.position).sub(meta.point).dot(meta.normal) > 0;
      });
      if (realisticRef.current) composer.render();
      else renderer.render(scene, camera);
    }
    function loop() {
      frame = 0;
      // While the camera moves or glides (damping), update() fires 'change', which asks for the next frame.
      controls.update();
      if (!dirty) return;
      dirty = false;
      draw();
    }
    function invalidate() {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(loop);
    }
    // The camera's glide to a stop has a long tail of sub-pixel moves; once it moves less than 0.1 cm (and turns
    // less than ~0.02°) since the last drawn frame, it counts as still and drawing stops.
    const onCameraChange = () => {
      const moved = camera.position.distanceToSquared(drawnPos) > 0.01;
      const turned = 1 - Math.abs(drawnQuat.dot(camera.quaternion)) > 1e-8;
      if (moved || turned) invalidate();
    };
    controls.addEventListener('change', onCameraChange);
    controls.addEventListener('start', invalidate);

    // Click (without dragging) picks an item.
    const raycaster = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const model = ctx.current?.model;
      const hit = model
        ? raycaster.intersectObjects(model.children, true).find((h) => h.object.visible && isVisible(h.object))
        : undefined;
      const ud = hit?.object.userData ?? {};
      onPickRef.current(ud.runId ?? null, ud.itemId ?? null, { part: ud.part, area: ud.area });
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    ctx.current = { renderer, scene, camera, controls, model: null, envMap, resetView, setLook, invalidate };
    setLook(realisticRef.current);
    resetView();

    return () => {
      cancelAnimationFrame(frame);
      controls.removeEventListener('change', onCameraChange);
      controls.removeEventListener('start', invalidate);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      controls.dispose();
      if (ctx.current?.model) disposeTree(ctx.current.model);
      envMap.dispose();
      gtao.dispose();
      composer.dispose();
      renderer.dispose();
      wrap.removeChild(renderer.domElement);
      ctx.current = null;
    };
  }, []);

  // Rebuild the model whenever the data or selection changes.
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    if (c.model) {
      c.scene.remove(c.model);
      disposeTree(c.model);
    }
    c.setLook(realistic);
    c.model = buildKitchen(data, selectedId, c.envMap, { picked, realistic });
    c.scene.add(c.model);
    c.invalidate();
  }, [data, selectedId, picked, realistic]);

  // Re-frame the camera when the room size changes.
  useEffect(() => ctx.current?.resetView(), [roomKey]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={wrapRef} className="h-full w-full" data-testid="scene3d" />
      <button
        className="btn absolute bottom-3 right-3 bg-white/95 shadow-sm"
        title={t('Reset view')}
        onClick={() => ctx.current?.resetView()}
      >
        <Maximize size={14} /> {t('Reset view')}
      </button>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-white/90 px-2 py-1 font-mono text-[11px] text-slate-500 shadow-sm">
        <span className="font-semibold text-slate-700">{t('3D')}</span> ·{' '}
        {hint ?? t('drag to orbit · right-drag to pan · scroll to zoom · click a cabinet to change its fronts')}
      </div>
    </div>
  );
}

const isVisible = (o: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
