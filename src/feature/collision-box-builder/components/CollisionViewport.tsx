import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Line, Edges } from '@react-three/drei';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mesh, Plane, Raycaster, Vector2, Vector3, Euler } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ViewportToolbar, type PreviewDirection } from './ViewportToolbar';
import { ViewportGizmoOverlay, ViewportGizmoScene, type ViewPreset } from './ViewportGizmo';
import type { CollisionBox, ShapeSet } from '../types/types';
import { getEffectiveStepValue } from '../lib/stepUtils';
import { snappedMovePatch, worldDeltaToShapeDelta, type DragAxisLock } from '../lib/viewportInteraction';
import { clampResizeFace, closestAxisParameter, type ResizeFace } from '../lib/viewportInteraction';
import { ShapeResizeHandles } from './ShapeResizeHandles';
import type { MutableRefObject } from 'react';
import type { Quaternion } from 'three';

interface ViewportProps {
  boxes: CollisionBox[];
  activeSet: ShapeSet;
  setVisibility: Record<ShapeSet, boolean>;
  selectedBoxId: string | null;
  moveAxis: DragAxisLock;
  moveStep: number;
  showResizeHandles: boolean;
  showPivotPoint: boolean;
  activePreviewDirection: PreviewDirection;
  isViewportToolbarOpen: boolean;
  onSelectBox: (id: string) => void;
  onMoveAxisChange: (axis: DragAxisLock) => void;
  onMoveStepChange: (step: number) => void;
  onResizeHandlesChange: (show: boolean) => void;
  onBeginShapeInteraction: (id: string) => void;
  onPreviewShapeBounds: (id: string, patch: Partial<CollisionBox>) => void;
  onCommitShapeInteraction: () => void;
  onCancelShapeInteraction: () => void;
  onPreviewDirectionChange: (direction: PreviewDirection) => void;
  onViewportToolbarToggle: () => void;
  cameraQuaternionRef: MutableRefObject<Quaternion>;
}

type DragControllerApi = { start: (event: PointerEvent, shape: CollisionBox, worldCenter: Vector3, resize?: { face: ResizeFace; origin: Vector3; direction: Vector3 }) => void };

function ViewportDragController({ apiRef, axis, step, direction, showResizeHandles, cameraQuaternionRef, begin, preview, commit, cancel, setReadout }: {
  apiRef: React.MutableRefObject<DragControllerApi | null>; axis: DragAxisLock; step: number; direction: PreviewDirection; showResizeHandles: boolean;
  cameraQuaternionRef: MutableRefObject<Quaternion>;
  begin: (id: string) => void; preview: (id: string, patch: Partial<CollisionBox>) => void; commit: () => void; cancel: () => void; setReadout: (value: string) => void;
}) {
  const { camera, gl } = useThree();
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | undefined;
  const controlsRef = useRef<OrbitControlsImpl | undefined>(controls);
  useFrame(() => cameraQuaternionRef.current.copy(camera.quaternion));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ pointerId: number; shape: CollisionBox; center: Vector3; startX: number; startY: number; started: boolean; startDistance: number; axis: DragAxisLock; step: number; direction: PreviewDirection; axisValid: boolean; resize?: { face: ResizeFace; origin: Vector3; direction: Vector3; initial: number } } | null>(null);
  const handlersRef = useRef({ begin, preview, commit, cancel });
  const optionsRef = useRef({ axis, step, direction });
  useLayoutEffect(() => {
    handlersRef.current = { begin, preview, commit, cancel };
    optionsRef.current = { axis, step, direction };
    controlsRef.current = controls;
    canvasRef.current = gl.domElement;
    apiRef.current = { start: (event, shape, worldCenter, resize) => {
      if (!event.isPrimary || event.button !== 0 || dragRef.current) return;
      const options = optionsRef.current;
      handlersRef.current.begin(shape.id);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const ndc = new Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const raycaster = new Raycaster(); raycaster.setFromCamera(ndc, camera);
      let startDistance = 0;
      let axisValid = true;
      if (options.axis !== 'Free') {
        const index = options.axis === 'X' ? 0 : options.axis === 'Y' ? 1 : 2;
        const unit = new Vector3(index === 0 ? 1 : 0, index === 1 ? 1 : 0, index === 2 ? 1 : 0);
        const parallel = raycaster.ray.direction.dot(unit);
        if (Math.abs(parallel) <= 0.98) {
          const v = raycaster.ray.origin.clone().sub(worldCenter);
          startDistance = (unit.dot(v) - parallel * raycaster.ray.direction.dot(v)) / (1 - parallel * parallel);
        } else axisValid = false;
      }
      try { canvas.setPointerCapture(event.pointerId); } catch { /* browser capture can fail during teardown */ }
      if (controlsRef.current) controlsRef.current.enabled = false;
      priorTouchAction.current = canvas.style.touchAction;
      canvas.style.touchAction = 'none';
      priorCursor.current = canvas.style.cursor;
      canvas.style.cursor = 'grabbing';
      const resizeStart = resize ? closestAxisParameter(raycaster.ray.origin, raycaster.ray.direction, resize.origin, resize.direction) : null;
      dragRef.current = { pointerId: event.pointerId, shape: { ...shape }, center: worldCenter, startX: event.clientX, startY: event.clientY, started: false, startDistance, axis: options.axis, step: options.step, direction: options.direction, axisValid, resize: resize && resizeStart !== null ? { ...resize, initial: resizeStart } : undefined };
    } };
  }, [apiRef, begin, camera, cancel, commit, controls, direction, gl, preview, step, axis]);
  const pendingPatch = useRef<{ id: string; patch: Partial<CollisionBox> } | null>(null);
  const frame = useRef<number | null>(null);
  const priorTouchAction = useRef<string | null>(null);
  const priorCursor = useRef<string | null>(null);
  const cancelResizeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const canvas = gl.domElement;
    const release = () => { if (controlsRef.current) controlsRef.current.enabled = true; };
    const flush = () => {
      frame.current = null;
      const pending = pendingPatch.current; pendingPatch.current = null;
      if (pending) handlersRef.current.preview(pending.id, pending.patch);
    };
    const finish = (shouldCancel: boolean) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      const pending = pendingPatch.current;
      pendingPatch.current = null;
      if (shouldCancel) handlersRef.current.cancel();
      else {
        if (pending) handlersRef.current.preview(pending.id, pending.patch);
        if (drag.started) handlersRef.current.commit(); else handlersRef.current.cancel();
      }
      release();
      setReadout('');
      if (priorTouchAction.current !== null) { canvas.style.touchAction = priorTouchAction.current; priorTouchAction.current = null; }
      if (priorCursor.current !== null) { canvas.style.cursor = priorCursor.current; priorCursor.current = null; }
      try { if (canvas.hasPointerCapture(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId); } catch { /* capture may already be gone */ }
    };
    cancelResizeRef.current = () => {
      if (dragRef.current?.resize) finish(true);
    };
    const pointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const threshold = event.pointerType === 'mouse' ? 4 : 8;
      if (!drag.started && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < threshold) return;
      drag.started = true;
      const rect = canvas.getBoundingClientRect();
      const ndc = new Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const raycaster = new Raycaster(); raycaster.setFromCamera(ndc, camera);
      const delta = new Vector3();
      if (drag.resize) {
        const parameter = closestAxisParameter(raycaster.ray.origin, raycaster.ray.direction, drag.resize.origin, drag.resize.direction);
        if (parameter === null) return;
        const face = drag.resize.face;
        const key = `${face.side}${face.axis}` as keyof CollisionBox;
        const sign = face.side === 'min' ? -1 : 1;
        const current = drag.resize.face.side === 'min' ? drag.shape[`min${drag.resize.face.axis}`] : drag.shape[`max${drag.resize.face.axis}`];
        const raw = current + (parameter - drag.resize.initial) * 16 * sign;
        const limited = clampResizeFace(drag.shape, face, raw);
        const effectiveStep = getEffectiveStepValue(drag.step, event);
        const snapped = current + Math.round((limited.value - current) / effectiveStep) * effectiveStep;
        const result = clampResizeFace(drag.shape, face, snapped);
        pendingPatch.current = { id: drag.shape.id, patch: { [key]: result.value } };
        setReadout(`${key} ${result.value}${result.clamped || result.value !== snapped ? ' — limit' : ''}`);
        if (frame.current === null) frame.current = requestAnimationFrame(flush);
        return;
      }
      if (drag.axis === 'Free') {
        const forward = camera.getWorldDirection(new Vector3());
        const components = [Math.abs(forward.x), Math.abs(forward.y), Math.abs(forward.z)];
        const dominant = components.indexOf(Math.max(...components));
        const normal = new Vector3(dominant === 0 ? 1 : 0, dominant === 1 ? 1 : 0, dominant === 2 ? 1 : 0);
        const plane = new Plane().setFromNormalAndCoplanarPoint(normal, drag.center);
        const startNdc = new Vector2(((drag.startX - rect.left) / rect.width) * 2 - 1, -((drag.startY - rect.top) / rect.height) * 2 + 1);
        const startRay = new Raycaster(); startRay.setFromCamera(startNdc, camera);
        if (Math.abs(startRay.ray.direction.dot(normal)) < 0.05 || Math.abs(raycaster.ray.direction.dot(normal)) < 0.05) return;
        const startPoint = startRay.ray.intersectPlane(plane, new Vector3());
        const point = raycaster.ray.intersectPlane(plane, new Vector3());
        if (!startPoint || !point) return;
        delta.copy(point).sub(startPoint).multiplyScalar(16);
        delta.setComponent(dominant, 0);
      } else {
        if (!drag.axisValid) return;
        const index = drag.axis === 'X' ? 0 : drag.axis === 'Y' ? 1 : 2;
        const unit = new Vector3(index === 0 ? 1 : 0, index === 1 ? 1 : 0, index === 2 ? 1 : 0);
        const parallel = Math.abs(raycaster.ray.direction.dot(unit));
        if (parallel > 0.98) return;
        const v = raycaster.ray.origin.clone().sub(drag.center);
        const s = (unit.dot(v) - raycaster.ray.direction.dot(unit) * raycaster.ray.direction.dot(v)) / (1 - parallel * parallel);
        delta.copy(unit).multiplyScalar((s - drag.startDistance) * 16);
      }
      const localDelta = worldDeltaToShapeDelta([delta.x, delta.y, delta.z], drag.shape, drag.direction);
      const effectiveStep = getEffectiveStepValue(drag.step, event);
      const patch = snappedMovePatch(drag.shape, localDelta, effectiveStep);
      pendingPatch.current = { id: drag.shape.id, patch };
      if (frame.current === null) frame.current = requestAnimationFrame(flush);
    };
    const pointerUp = (event: PointerEvent) => { if (dragRef.current?.pointerId === event.pointerId) finish(false); };
    const pointerCancel = (event: PointerEvent) => { if (dragRef.current?.pointerId === event.pointerId) finish(true); };
    const lostCapture = (event: PointerEvent) => { if (dragRef.current?.pointerId === event.pointerId) finish(true); };
    const blur = () => finish(true);
    const keydown = (event: KeyboardEvent) => {
      if (!dragRef.current) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); finish(true); }
      else { event.stopImmediatePropagation(); if (event.ctrlKey || event.metaKey || event.key.startsWith('Arrow')) event.preventDefault(); }
    };
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerCancel);
    canvas.addEventListener('lostpointercapture', lostCapture);
    window.addEventListener('blur', blur);
    window.addEventListener('keydown', keydown, true);
    return () => { finish(true); canvas.removeEventListener('pointermove', pointerMove); canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerCancel); canvas.removeEventListener('lostpointercapture', lostCapture); window.removeEventListener('blur', blur); window.removeEventListener('keydown', keydown, true); };
  }, [camera, gl, controls, setReadout]);

  useEffect(() => {
    if (!showResizeHandles) cancelResizeRef.current();
  }, [showResizeHandles]);

  return null;
}

const markerColorMap = {
  'Light Blue': '#60a5fa',
  Yellow: '#facc15',
  Orange: '#fb923c',
  Red: '#f87171',
  Purple: '#a78bfa',
  Blue: '#3b82f6',
  Green: '#34d399',
  Lime: '#a3e635',
  Pink: '#f472b6',
  Silver: '#cbd5e1',
};

const menuOptions: Array<{ label: string; preset: ViewPreset }> = [
  { label: 'Initial View', preset: 'default' },
  { label: 'Top View (+Y)', preset: 'top' },
  { label: 'Bottom View (-Y)', preset: 'bottom' },
  { label: 'Front View (+Z)', preset: 'front' },
  { label: 'Back View (-Z)', preset: 'back' },
  { label: 'Right View (+X)', preset: 'right' },
  { label: 'Left View (-X)', preset: 'left' },
];

const presetViewMap: Record<ViewPreset, { position: [number, number, number]; target: [number, number, number]; previewDirection: PreviewDirection }> = {
  default: { position: [2.2, 2.2, 3.2], target: [0, 0, 0], previewDirection: 'NORTH' },
  top: { position: [0, 4.2, 0.01], target: [0, 0, 0], previewDirection: 'NORTH' },
  bottom: { position: [0, -4.2, 0.01], target: [0, 0, 0], previewDirection: 'NORTH' },
  front: { position: [0, 0, 4.2], target: [0, 0, 0], previewDirection: 'NORTH' },
  back: { position: [0, 0, -4.2], target: [0, 0, 0], previewDirection: 'SOUTH' },
  right: { position: [4.2, 0, 0], target: [0, 0, 0], previewDirection: 'EAST' },
  left: { position: [-4.2, 0, 0], target: [0, 0, 0], previewDirection: 'WEST' },
};

const noRaycast = () => undefined;

export function CollisionViewport({
  boxes,
  activeSet,
  setVisibility,
  selectedBoxId,
  moveAxis,
  moveStep,
  showResizeHandles,
  showPivotPoint,
  activePreviewDirection,
  isViewportToolbarOpen,
  onSelectBox,
  onMoveAxisChange,
  onMoveStepChange,
  onResizeHandlesChange,
  onBeginShapeInteraction,
  onPreviewShapeBounds,
  onCommitShapeInteraction,
  onCancelShapeInteraction,
  onPreviewDirectionChange,
  onViewportToolbarToggle,
  cameraQuaternionRef,
}: ViewportProps) {
  const dragControllerRef = useRef<DragControllerApi | null>(null);
  const [resizeReadout, setResizeReadout] = useState('');
  const [contextMenuPosition, setContextMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [adjustedContextMenuPosition, setAdjustedContextMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const centerPixelGridLines = [];
  const startPos = -0.5;
  const step = 1.0 / 16;

  for (let i = 0; i <= 16; i++) {
    const offset = startPos + i * step;
    centerPixelGridLines.push(
      <Line key={`z-${i}`} points={[[offset, -0.5, -0.5], [offset, -0.5, 0.5]]} color="#e4e4e7" lineWidth={1} />
    );
    centerPixelGridLines.push(
      <Line key={`x-${i}`} points={[[-0.5, -0.5, offset], [0.5, -0.5, offset]]} color="#e4e4e7" lineWidth={1} />
    );
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>, box: CollisionBox, center: Vector3) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    onSelectBox(box.id);
    dragControllerRef.current?.start(event.nativeEvent, box, center);
  };

  useEffect(() => () => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }
  }, []);

  useEffect(() => {
    if (!adjustedContextMenuPosition) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (contextMenuRef.current?.contains(event.target as Node)) {
        return;
      }

      setContextMenuPosition(null);
      setAdjustedContextMenuPosition(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenuPosition(null);
        setAdjustedContextMenuPosition(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [adjustedContextMenuPosition]);

  useLayoutEffect(() => {
    const applyPosition = (nextPosition: { x: number; y: number } | null) => {
      setAdjustedContextMenuPosition(nextPosition);
    };

    if (!contextMenuPosition) {
      const frameId = window.requestAnimationFrame(() => {
        applyPosition(null);
      });

      return () => cancelAnimationFrame(frameId);
    }

    const frameId = window.requestAnimationFrame(() => {
      const menuWidth = contextMenuRef.current?.offsetWidth ?? 176;
      const menuHeight = contextMenuRef.current?.offsetHeight ?? 220;
      const padding = 12;
      const maxX = Math.max(padding, window.innerWidth - menuWidth - padding);
      const maxY = Math.max(padding, window.innerHeight - menuHeight - padding);

      applyPosition({
        x: Math.min(Math.max(contextMenuPosition.x, padding), maxX),
        y: Math.min(Math.max(contextMenuPosition.y, padding), maxY),
      });
    });

    return () => cancelAnimationFrame(frameId);
  }, [contextMenuPosition]);

  const animateCameraToPreset = (preset: ViewPreset) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const presetData = presetViewMap[preset];
    const startPosition = controls.object.position.clone();
    const startTarget = controls.target.clone();
    const endPosition = new Vector3(...presetData.position);
    const endTarget = new Vector3(...presetData.target);
    const duration = 220;
    const startTime = performance.now();

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const tick = (time: number) => {
      const progress = Math.min(1, (time - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      controls.object.position.lerpVectors(startPosition, endPosition, eased);
      controls.target.lerpVectors(startTarget, endTarget, eased);
      controls.update();

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(tick);
      }
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const handleViewChange = (preset: ViewPreset) => {
    setContextMenuPosition(null);
    setAdjustedContextMenuPosition(null);
    animateCameraToPreset(preset);
  };

  const getPreviewBounds = (box: CollisionBox) => {
    switch (activePreviewDirection) {
      case 'SOUTH':
        return {
          minX: 16 - box.maxX,
          maxX: 16 - box.minX,
          minZ: 16 - box.maxZ,
          maxZ: 16 - box.minZ,
        };
      case 'WEST':
        return {
          minX: box.minZ,
          maxX: box.maxZ,
          minZ: 16 - box.maxX,
          maxZ: 16 - box.minX,
        };
      case 'EAST':
        return {
          minX: 16 - box.maxZ,
          maxX: 16 - box.minZ,
          minZ: box.minX,
          maxZ: box.maxX,
        };
      case 'NORTH':
      default:
        return {
          minX: box.minX,
          maxX: box.maxX,
          minZ: box.minZ,
          maxZ: box.maxZ,
        };
    }
  };

  const previewDirectionLabel = activePreviewDirection === 'NORTH'
    ? 'North'
    : activePreviewDirection === 'SOUTH'
      ? 'South'
      : activePreviewDirection === 'EAST'
        ? 'East'
        : 'West';

  const previewDirectionMatrix = activePreviewDirection === 'NORTH'
    ? '0°'
    : activePreviewDirection === 'SOUTH'
      ? '180°'
      : activePreviewDirection === 'EAST'
        ? '270°'
        : '90°';

  return (
    <div
      className="relative h-[320px] w-full overflow-visible rounded-lg border border-border bg-muted cursor-grab sm:h-[380px] md:h-[460px] lg:h-[560px] xl:h-[640px]"
    >
      <Canvas camera={{ position: [2.2, 2.2, 3.2], fov: 45 }}>
        <ViewportDragController apiRef={dragControllerRef} axis={moveAxis} step={moveStep} direction={activePreviewDirection} showResizeHandles={showResizeHandles} cameraQuaternionRef={cameraQuaternionRef} begin={onBeginShapeInteraction} preview={onPreviewShapeBounds} commit={onCommitShapeInteraction} cancel={onCancelShapeInteraction} setReadout={setResizeReadout} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[10, 15, 10]} intensity={0.4} />

        <OrbitControls ref={controlsRef} makeDefault enableDamping dampingFactor={0.05} />
        <ViewportGizmoScene />

        {/* 3x3 Outer Borders */}
        {[-1.5, -0.5, 0.5, 1.5].map((coord, i) => (
          <group key={`outer-grid-${i}`}>
            <Line points={[[coord, -0.5, -1.5], [coord, -0.5, 1.5]]} color="#d4d4d8" lineWidth={1.5} />
            <Line points={[[-1.5, -0.5, coord], [1.5, -0.5, coord]]} color="#d4d4d8" lineWidth={1.5} />
          </group>
        ))}

        {/* Isolated Center Subdivisions */}
        {centerPixelGridLines}

        {/* Core Block Cage Wireframe */}
        <group position={[0, 0, 0]}>
          <Line points={[[-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]]} color="#d4d4d8" lineWidth={1} />
          <Line points={[[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5]]} color="#d4d4d8" lineWidth={1} />
          <Line points={[[0.5, -0.5, -0.5], [0.5, 0.5, -0.5]]} color="#d4d4d8" lineWidth={1} />
          <Line points={[[0.5, -0.5, 0.5], [0.5, 0.5, 0.5]]} color="#d4d4d8" lineWidth={1} />
          <Line points={[[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5]]} color="#d4d4d8" lineWidth={1} />
        </group>

        {/* Orientation Accents */}
        <Line points={[[-0.5, -0.495, -0.5], [0.5, -0.495, -0.5]]} color="#ef4444" lineWidth={3.5} />
        <Line points={[[-0.5, -0.495, -0.5], [-0.5, -0.495, 0.5]]} color="#3b82f6" lineWidth={3.5} />

        {/* Hitboxes */}
        {boxes.map((box) => {
          if (!box.visible || !setVisibility[box.set]) return null;
          const isActiveSet = box.set === activeSet;
          const isSelected = isActiveSet && box.id === selectedBoxId;

          const { minX, maxX, minZ, maxZ } = getPreviewBounds(box);
          const width = (maxX - minX) / 16;
          const height = (box.maxY - box.minY) / 16;
          const depth = (maxZ - minZ) / 16;

          const posX = (minX + maxX) / 32 - 0.5;
          const posY = (box.minY + box.maxY) / 32 - 0.5;
          const posZ = (minZ + maxZ) / 32 - 0.5;
          const pivotX = box.pivotX / 16 - 0.5;
          const pivotY = box.pivotY / 16 - 0.5;
          const pivotZ = box.pivotZ / 16 - 0.5;
          const rotationX = (box.rotationX * Math.PI) / 180;
          const rotationY = (box.rotationY * Math.PI) / 180;
          const rotationZ = (box.rotationZ * Math.PI) / 180;

          const markerColor = box.markerColor ? markerColorMap[box.markerColor] : '#71717a';

          return (
            <group key={box.id}>
              {showPivotPoint && isActiveSet ? (
                <group>
                  <mesh position={[pivotX, pivotY, pivotZ]}>
                    <sphereGeometry args={[0.025, 12, 12]} />
                    <meshBasicMaterial color={isSelected ? '#fbbf24' : markerColor} />
                  </mesh>
                  <Line points={[[pivotX, pivotY, pivotZ], [posX, posY, posZ]]} color={isSelected ? '#f59e0b' : markerColor} lineWidth={1.5} />
                </group>
              ) : null}
              <group
                position={[pivotX, pivotY, pivotZ]}
                onPointerDown={isActiveSet ? (e) => {
                  const center = new Vector3(posX, posY, posZ);
                  const pivot = new Vector3(pivotX, pivotY, pivotZ);
                  center.sub(pivot).applyEuler(new Euler(rotationX, rotationY, rotationZ, 'XYZ')).add(pivot);
                  handlePointerDown(e as unknown as React.PointerEvent<HTMLElement>, box, center);
                } : undefined}
              >
                <group rotation={[rotationX, rotationY, rotationZ]}>
                  <group position={[(posX - pivotX), (posY - pivotY), (posZ - pivotZ)]}>
                    {box.set === 'collision' ? (
                      <mesh raycast={isActiveSet ? Mesh.prototype.raycast : noRaycast}>
                        <boxGeometry args={[width, height, depth]} />
                        <meshStandardMaterial
                          color={isSelected ? '#f59e0b' : markerColor}
                          transparent
                          opacity={isActiveSet ? (isSelected ? 0.5 : 0.35) : 0.15}
                          roughness={0.5}
                        />
                        <Edges
                          color={isSelected ? '#fbbf24' : markerColor}
                          lineWidth={isSelected ? 2 : 1.5}
                          transparent
                          opacity={isActiveSet ? 1 : 0.5}
                        />
                      </mesh>
                    ) : (
                      <mesh raycast={isActiveSet ? Mesh.prototype.raycast : noRaycast}>
                        <boxGeometry args={[width, height, depth]} />
                        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
                        <Edges
                          color={isSelected ? '#fbbf24' : markerColor}
                          lineWidth={isSelected ? 3 : 1.5}
                          transparent
                          opacity={isActiveSet ? 1 : 0.5}
                        />
                      </mesh>
                    )}
                  </group>
                  {isSelected && isActiveSet && showResizeHandles ? <ShapeResizeHandles box={box} center={[(posX - pivotX), (posY - pivotY), (posZ - pivotZ)]} dimensions={[width, height, depth]}
                    onHover={() => undefined}
                    onStart={(event, shape, face, origin, direction) => {
                      event.stopPropagation(); onSelectBox(shape.id);
                      const mapped = activePreviewDirection === 'WEST'
                        ? face.axis === 'X' ? { axis: 'Z' as const, side: face.side } : face.axis === 'Z' ? { axis: 'X' as const, side: face.side === 'min' ? 'max' as const : 'min' as const } : face
                        : activePreviewDirection === 'EAST'
                          ? face.axis === 'X' ? { axis: 'Z' as const, side: face.side === 'min' ? 'max' as const : 'min' as const } : face.axis === 'Z' ? { axis: 'X' as const, side: face.side } : face
                          : face.axis === 'X' || face.axis === 'Z' ? { ...face, side: activePreviewDirection === 'SOUTH' ? face.side === 'min' ? 'max' as const : 'min' as const : face.side } : face;
                      dragControllerRef.current?.start(event.nativeEvent, shape, origin, { face: mapped, origin, direction });
                    }} /> : null}
                </group>
              </group>
            </group>
          );
        })}
      </Canvas>

      <ViewportToolbar
        activeDirection={activePreviewDirection}
        showResizeHandles={showResizeHandles}
        isOpen={isViewportToolbarOpen}
        onDirectionChange={onPreviewDirectionChange}
        onResizeHandlesChange={onResizeHandlesChange}
        onToggle={onViewportToolbarToggle}
      />

      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex max-w-[calc(100%-6rem)] flex-col items-start gap-1.5">
        <div
          role="status"
          aria-live="polite"
          className={resizeReadout
            ? 'max-w-full min-w-[14ch] truncate rounded border border-border bg-background/90 px-2 py-1 text-left font-mono text-[10px] text-muted-foreground'
            : 'sr-only'}
        >
          {resizeReadout}
        </div>
        {activePreviewDirection !== 'NORTH' ? (
          <div className="rounded-lg border border-border bg-background/60 px-3 py-1.5 text-xs font-mono shadow-sm backdrop-blur-md select-none">
            <span className="text-amber-500">Facing: {previewDirectionLabel} ({previewDirectionMatrix})</span>
          </div>
        ) : null}
        <div className="w-[27ch] max-w-full truncate rounded border border-border bg-background/90 px-2 py-1 text-left text-[11px] font-medium text-foreground select-none">
          Editing: {activeSet === 'collision' ? 'Collision' : 'Selection'}{!setVisibility[activeSet] ? ' (hidden)' : ''}
        </div>
      </div>

      <ViewportGizmoOverlay onViewChange={handleViewChange} onContextMenuRequest={(x, y) => setContextMenuPosition({ x, y })} />

      {adjustedContextMenuPosition ? (
        <div
          ref={contextMenuRef}
          className="pointer-events-auto fixed z-20 min-w-[11rem] rounded-xl border border-border bg-background/95 p-1.5 shadow-xl backdrop-blur-md"
          style={{ left: adjustedContextMenuPosition.x, top: adjustedContextMenuPosition.y }}
        >
          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            View presets
          </div>
          {menuOptions.map((option) => (
            <button
              key={option.preset}
              type="button"
              className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm text-foreground transition hover:bg-accent"
              onClick={() => handleViewChange(option.preset)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="pointer-events-auto absolute right-2.5 top-2.5 z-10 flex max-w-[calc(100%-4.75rem)] flex-wrap items-center justify-end gap-1 rounded border border-border bg-background/95 px-1.5 py-1 shadow-sm">
        {(['Free', 'X', 'Y', 'Z'] as const).map((axis) => (
          <button
            key={axis}
            type="button"
            onClick={() => onMoveAxisChange(axis)}
            className={`min-w-[1.45rem] rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${moveAxis === axis ? 'bg-foreground text-background' : 'text-foreground hover:bg-accent'}`}
          >
            {axis}
          </button>
        ))}
        <label className="flex items-center gap-1 rounded border border-border bg-background px-1 py-0.5 text-[10px] font-medium text-muted-foreground">
          <span className="whitespace-nowrap">S</span>
          <select
            value={moveStep}
            onChange={(event) => {
              const nextStep = Number(event.target.value);
              if (!Number.isNaN(nextStep)) {
                onMoveStepChange(nextStep);
              }
            }}
            className="rounded border-0 bg-transparent px-0.5 py-0 text-[10px] font-medium text-foreground outline-none"
          >
            {[0.1, 0.25, 0.5, 1].map((step) => (
              <option key={step} value={step}>
                {step}
              </option>
            ))}
          </select>
        </label>
      </div>

    </div>
  );
}
