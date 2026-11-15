import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, OrbitControls, TransformControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useStudioStore } from '../store/useStudioStore';
import { RoomMesh } from './RoomMesh';
import { ParametricCabinetMesh } from './ParametricCabinetMesh';
import { CameraPreset, LightingPreset } from '../types/scene';
import { metersToMm, mmToMeters, snapMm } from '../utils/units';

interface KitchenViewport3DProps {
  onRegisterSnapshot?: (captureFn: () => string | undefined) => void;
  onRegisterSceneRefs?: (getter: () => { scene: THREE.Scene | null; camera: THREE.Camera | null }) => void;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|softpipe|software/.test(renderer);
  } catch {
    return false;
  }
}

function StudioEnvironmentLighting({ preset }: { preset: LightingPreset }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene]);

  const lightConfig = useMemo(() => {
    if (preset === 'warm_architectural') {
      return {
        bg: '#eae4dc',
        ambient: 0.55,
        keyColor: '#fff0d8',
        keyIntensity: 2.0,
        fillColor: '#d9e7ff',
        fillIntensity: 0.75,
      };
    }
    if (preset === 'evening_luxury') {
      return {
        bg: '#1c2331',
        ambient: 0.38,
        keyColor: '#ffdca8',
        keyIntensity: 2.2,
        fillColor: '#7ca2d6',
        fillIntensity: 0.65,
      };
    }
    return {
      bg: '#eef1f5',
      ambient: 0.62,
      keyColor: '#ffffff',
      keyIntensity: 1.85,
      fillColor: '#e2ecff',
      fillIntensity: 0.85,
    };
  }, [preset]);

  return (
    <>
      <color attach="background" args={[lightConfig.bg]} />
      <ambientLight intensity={lightConfig.ambient} />
      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.45]} />
      <directionalLight
        position={[3.8, 5.2, 4.5]}
        intensity={lightConfig.keyIntensity}
        color={lightConfig.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-4.2, 3.2, -2.5]} intensity={lightConfig.fillIntensity} color={lightConfig.fillColor} />
    </>
  );
}

function CameraPresetController({
  orbitRef,
  roomLengthMm,
  roomWidthMm,
  roomHeightMm,
  preset,
  trigger,
}: {
  orbitRef: React.RefObject<OrbitControlsImpl | null>;
  roomLengthMm: number;
  roomWidthMm: number;
  roomHeightMm: number;
  preset: CameraPreset;
  trigger: number;
}) {
  const { camera } = useThree();

  useEffect(() => {
    const L = mmToMeters(roomLengthMm);
    const W = mmToMeters(roomWidthMm);
    const H = mmToMeters(roomHeightMm);
    const target = new THREE.Vector3(0, H * 0.36, -W * 0.14);

    if (preset === 'front') {
      camera.position.set(0, H * 0.48, Math.max(3.4, L * 1.15));
      target.set(0, H * 0.4, -W * 0.25);
    } else if (preset === 'top') {
      camera.position.set(0, Math.max(5.0, Math.max(L, W) * 1.55), 0.01);
      target.set(0, 0, 0);
    } else if (preset === 'left') {
      camera.position.set(Math.max(3.6, L * 1.05), H * 0.55, W * 0.2);
      target.set(-L * 0.1, H * 0.38, -W * 0.15);
    } else if (preset === 'kitchen_focus') {
      camera.position.set(L * 0.45, H * 0.56, Math.max(2.4, W * 1.35));
      target.set(0, H * 0.36, -W * 0.28);
    } else {
      camera.position.set(Math.max(2.3, L * 0.68), Math.max(2.0, H * 0.78), Math.max(2.9, W * 1.65));
    }

    camera.lookAt(target);
    if (orbitRef.current) {
      orbitRef.current.target.copy(target);
      orbitRef.current.update();
    }
  }, [preset, trigger, roomLengthMm, roomWidthMm, roomHeightMm, camera, orbitRef]);

  return null;
}

export function KitchenViewport3D({ onRegisterSnapshot, onRegisterSceneRefs }: KitchenViewport3DProps) {
  const scene = useStudioStore((s) => s.scene);
  const selectedObjectId = useStudioStore((s) => s.selectedObjectId);
  const hoveredObjectId = useStudioStore((s) => s.hoveredObjectId);
  const transformMode = useStudioStore((s) => s.transformMode);
  const snapStepMm = useStudioStore((s) => s.snapStepMm);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showMeasurements = useStudioStore((s) => s.showMeasurements);
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraTrigger = useStudioStore((s) => s.cameraTrigger);

  const selectObject = useStudioStore((s) => s.selectObject);
  const setHoveredObject = useStudioStore((s) => s.setHoveredObject);
  const updateObjectTransform = useStudioStore((s) => s.updateObjectTransform);

  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const objectGroupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeSceneRef = useRef<THREE.Scene | null>(null);
  const threeCameraRef = useRef<THREE.Camera | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<THREE.Group | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const registerGroupRef = useCallback((id: string, group: THREE.Group | null) => {
    if (group) {
      objectGroupRefs.current.set(id, group);
    } else {
      objectGroupRefs.current.delete(id);
    }
  }, []);

  // Keep selectedGroup in sync with selectedObjectId
  useEffect(() => {
    if (!selectedObjectId) {
      setSelectedGroup(null);
      return;
    }
    const found = objectGroupRefs.current.get(selectedObjectId) || null;
    setSelectedGroup(found);
  }, [selectedObjectId, scene.objects]);

  useEffect(() => {
    if (!onRegisterSnapshot) return;
    onRegisterSnapshot(() => {
      try {
        return glCanvasRef.current?.toDataURL('image/jpeg', 0.72);
      } catch {
        return undefined;
      }
    });
  }, [onRegisterSnapshot]);

  useEffect(() => {
    if (!onRegisterSceneRefs) return;
    onRegisterSceneRefs(() => ({
      scene: threeSceneRef.current,
      camera: threeCameraRef.current,
    }));
  }, [onRegisterSceneRefs]);

  const selectedObj = useMemo(
    () => scene.objects.find((o) => o.id === selectedObjectId) || null,
    [scene.objects, selectedObjectId]
  );

  const syncTransformToStore = useCallback(() => {
    if (!selectedObjectId || !selectedGroup) return;
    const rawX = metersToMm(selectedGroup.position.x);
    const rawY = Math.max(0, metersToMm(selectedGroup.position.y));
    const rawZ = metersToMm(selectedGroup.position.z);

    const nextPos = {
      x: snapStepMm > 0 ? snapMm(rawX, snapStepMm) : Math.round(rawX),
      y: snapStepMm > 0 ? snapMm(rawY, snapStepMm) : Math.round(rawY),
      z: snapStepMm > 0 ? snapMm(rawZ, snapStepMm) : Math.round(rawZ),
    };

    const rotY = Math.round(THREE.MathUtils.radToDeg(selectedGroup.rotation.y));
    updateObjectTransform(selectedObjectId, nextPos, {
      x: 0,
      y: rotY,
      z: 0,
    });
  }, [selectedObjectId, selectedGroup, snapStepMm, updateObjectTransform]);

  const roomL_M = mmToMeters(scene.room.lengthMm);
  const roomW_M = mmToMeters(scene.room.widthMm);

  return (
    <div className="relative w-full h-full bg-slate-100 select-none overflow-hidden">
      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-900/90 text-white p-6 text-center">
          <p className="text-sm font-semibold text-amber-400">3D WebGL Viewport Context Resetting...</p>
          <p className="text-xs text-slate-300 mt-1">Restoring hardware/software graphics context safely.</p>
        </div>
      )}

      <Canvas
        shadows
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [2.45, 2.15, 3.15], fov: 44, near: 0.05, far: 60 }}
        gl={{
          antialias: !isSoftwareGl,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
          powerPreference: 'high-performance',
        }}
        onPointerMissed={() => selectObject(null)}
        onCreated={({ gl, scene: threeScene, camera: threeCamera }) => {
          glCanvasRef.current = gl.domElement;
          threeSceneRef.current = threeScene;
          threeCameraRef.current = threeCamera;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <StudioEnvironmentLighting preset={scene.lighting} />

        <CameraPresetController
          orbitRef={orbitRef}
          roomLengthMm={scene.room.lengthMm}
          roomWidthMm={scene.room.widthMm}
          roomHeightMm={scene.room.heightMm}
          preset={cameraPreset}
          trigger={cameraTrigger}
        />

        <OrbitControls
          ref={orbitRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={1.0}
          maxDistance={16.0}
          maxPolarAngle={Math.PI / 2 - 0.02}
        />

        {/* Room Shell */}
        <RoomMesh
          room={scene.room}
          showMeasurements={showMeasurements}
          onFloorClick={() => selectObject(null)}
        />

        {/* Architectural Metric Floor Grid */}
        {showGrid && (
          <Grid
            position={[0, 0.002, 0]}
            args={[Math.max(8, roomL_M + 4), Math.max(8, roomW_M + 4)]}
            cellSize={0.15}
            cellThickness={0.5}
            cellColor="#94a3b8"
            sectionSize={0.6}
            sectionThickness={1}
            sectionColor="#64748b"
            fadeDistance={14}
            fadeStrength={1.2}
          />
        )}

        {/* Parametric Kitchen Modules */}
        {scene.objects.map((obj) => (
          <ParametricCabinetMesh
            key={obj.id}
            object={obj}
            isSelected={obj.id === selectedObjectId}
            isHovered={obj.id === hoveredObjectId}
            showMeasurements={showMeasurements}
            registerGroupRef={registerGroupRef}
            onSelect={(id, grp) => {
              selectObject(id);
              if (grp) setSelectedGroup(grp);
            }}
            onHover={setHoveredObject}
          />
        ))}

        {/* Interactive Gizmo for Move / Rotate in 3D Space */}
        {selectedObj && !selectedObj.locked && selectedGroup && transformMode !== 'select' && (
          <TransformControls
            key={selectedObj.id}
            object={selectedGroup}
            mode={transformMode}
            size={0.78}
            showX={transformMode === 'translate'}
            showY={transformMode === 'rotate' || transformMode === 'translate'}
            showZ={transformMode === 'translate'}
            translationSnap={snapStepMm > 0 ? mmToMeters(snapStepMm) : null}
            rotationSnap={THREE.MathUtils.degToRad(15)}
            onMouseDown={() => {
              if (orbitRef.current) orbitRef.current.enabled = false;
            }}
            onMouseUp={() => {
              if (orbitRef.current) orbitRef.current.enabled = true;
              syncTransformToStore();
            }}
          />
        )}
      </Canvas>

      {/* Bottom-Left HUD Helper Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/85 px-3 py-1.5 text-[11px] text-slate-200 border border-slate-700/70 shadow-md">
        <span className="font-semibold text-amber-400">3D Controls</span>
        <span className="text-slate-400">|</span>
        <span>Left Drag: Orbit</span>
        <span className="text-slate-500">·</span>
        <span>Right Drag: Pan</span>
        <span className="text-slate-500">·</span>
        <span>Scroll: Zoom</span>
        <span className="text-slate-500">·</span>
        <span>Click Unit: Select / Gizmo ({transformMode === 'translate' ? 'Move' : transformMode === 'rotate' ? 'Rotate' : 'Inspect'})</span>
      </div>

      {/* Bottom-Right Live Room Spec Pill */}
      <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg bg-slate-950/85 px-3 py-1.5 text-[11px] font-mono text-slate-200 border border-slate-700/70 shadow-md">
        Room: <span className="text-amber-300 font-semibold">{scene.room.lengthMm}</span> ×{' '}
        <span className="text-sky-300 font-semibold">{scene.room.widthMm}</span> ×{' '}
        <span className="text-emerald-300 font-semibold">{scene.room.heightMm} mm</span> ·{' '}
        <span className="text-slate-300">{scene.objects.length} Units</span>
      </div>
    </div>
  );
}
