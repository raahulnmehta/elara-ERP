import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { DimensionBadge3D } from './DimensionBadge3D';
import { RoomConfig } from '../types/scene';
import { findMaterialSpec, getMaterialFromSpec } from '../materials/materialLibrary';
import { formatFeetInches, formatMm, mmToMeters } from '../utils/units';

interface RoomMeshProps {
  room: RoomConfig;
  showMeasurements: boolean;
  onFloorClick?: () => void;
}

export function RoomMesh({ room, showMeasurements, onFloorClick }: RoomMeshProps) {
  const L = mmToMeters(room.lengthMm);
  const W = mmToMeters(room.widthMm);
  const H = mmToMeters(room.heightMm);
  const wallT = mmToMeters(room.wallThicknessMm || 150);
  const skirtH = mmToMeters(room.skirtingHeightMm || 90);

  const floorMaterial = useMemo(() => {
    const spec = findMaterialSpec(room.floorMaterialId, 'floor_warm_terrazzo');
    return getMaterialFromSpec(spec, Math.max(1, room.lengthMm / 900), Math.max(1, room.widthMm / 900));
  }, [room.floorMaterialId, room.lengthMm, room.widthMm]);

  const wallMaterial = useMemo(() => {
    const spec = findMaterialSpec(room.wallMaterialId, 'wall_warm_alabaster');
    return getMaterialFromSpec(spec, 2, 2);
  }, [room.wallMaterialId]);

  const skirtingMaterial = useMemo(() => {
    const spec = findMaterialSpec('carcase_linen_grey', 'carcase_linen_grey');
    return getMaterialFromSpec(spec, 1, 1);
  }, []);

  const corniceMaterial = useMemo(() => {
    const spec = findMaterialSpec('shutter_ivory_acrylic', 'shutter_ivory_acrylic');
    return getMaterialFromSpec(spec, 1, 1);
  }, []);

  // Architectural room edge coordinates in metres
  const xMin = -L / 2;
  const xMax = L / 2;
  const zMin = -W / 2;
  const zMax = W / 2;

  return (
    <group name="kitchen-room-shell">
      {/* Main Architectural Floor Slab */}
      <mesh
        name="room_floor_slab"
        userData={{ elaraCategory: 'room_floor', elaraMaterialId: room.floorMaterialId }}
        position={[0, -0.025, 0]}
        receiveShadow
        material={floorMaterial}
        onClick={(e) => {
          e.stopPropagation();
          onFloorClick?.();
        }}
      >
        <boxGeometry args={[L, 0.05, W]} />
      </mesh>

      {/* Back Structural Wall (along X axis at z = -W/2) */}
      <mesh
        name="room_wall_back"
        userData={{ elaraCategory: 'room_wall', elaraMaterialId: room.wallMaterialId }}
        position={[0, H / 2, zMin - wallT / 2]}
        receiveShadow
        castShadow
        material={wallMaterial}
        onClick={(e) => {
          e.stopPropagation();
          onFloorClick?.();
        }}
      >
        <boxGeometry args={[L + wallT * 2, H, wallT]} />
      </mesh>

      {/* Left Architectural Return Wall (along Z axis at x = -L/2) */}
      <mesh
        name="room_wall_left"
        userData={{ elaraCategory: 'room_wall', elaraMaterialId: room.wallMaterialId }}
        position={[xMin - wallT / 2, H / 2, 0]}
        receiveShadow
        castShadow
        material={wallMaterial}
        onClick={(e) => {
          e.stopPropagation();
          onFloorClick?.();
        }}
      >
        <boxGeometry args={[wallT, H, W]} />
      </mesh>

      {/* Low Architectural Cutaway Curb on Right Edge so room bounds are unmistakable */}
      <mesh name="room_wall_curb_right" userData={{ elaraCategory: 'room_wall', elaraMaterialId: room.wallMaterialId }} position={[xMax + 0.02, 0.06, 0]} receiveShadow material={wallMaterial}>
        <boxGeometry args={[0.04, 0.12, W]} />
      </mesh>

      {/* Subtle Wall Skirting along Back & Left Walls */}
      {skirtH > 0 && (
        <>
          <mesh name="room_skirting_back" position={[0, skirtH / 2, zMin + 0.008]} receiveShadow material={skirtingMaterial}>
            <boxGeometry args={[L, skirtH, 0.016]} />
          </mesh>
          <mesh name="room_skirting_left" position={[xMin + 0.008, skirtH / 2, 0]} receiveShadow material={skirtingMaterial}>
            <boxGeometry args={[0.016, skirtH, W]} />
          </mesh>
        </>
      )}

      {/* Optional Architectural Ceiling Cornice Molding */}
      {room.ceilingCornice && (
        <>
          <mesh name="room_cornice_back" position={[0, H - 0.03, zMin + 0.02]} material={corniceMaterial}>
            <boxGeometry args={[L, 0.06, 0.04]} />
          </mesh>
          <mesh name="room_cornice_left" position={[xMin + 0.02, H - 0.03, 0]} material={corniceMaterial}>
            <boxGeometry args={[0.04, 0.06, W]} />
          </mesh>
        </>
      )}

      {/* Architectural Room Dimension Lines (mm) */}
      {showMeasurements && (
        <group name="room-dimensions">
          {/* Room Length X Dimension Line along Front Floor Edge */}
          <Line
            points={[
              [xMin, 0.015, zMax + 0.22],
              [xMax, 0.015, zMax + 0.22],
            ]}
            color="#d97706"
            lineWidth={1.6}
          />
          <Line
            points={[
              [xMin, 0.015, zMax + 0.06],
              [xMin, 0.015, zMax + 0.3],
            ]}
            color="#d97706"
            lineWidth={1.2}
          />
          <Line
            points={[
              [xMax, 0.015, zMax + 0.06],
              [xMax, 0.015, zMax + 0.3],
            ]}
            color="#d97706"
            lineWidth={1.2}
          />
          <DimensionBadge3D
            position={[0, 0.08, zMax + 0.26]}
            text={`L: ${formatMm(room.lengthMm)} (${formatFeetInches(room.lengthMm)})`}
            accentHex="#fcd34d"
          />

          {/* Room Width Z Dimension Line along Right Edge */}
          <Line
            points={[
              [xMax + 0.22, 0.015, zMin],
              [xMax + 0.22, 0.015, zMax],
            ]}
            color="#0284c7"
            lineWidth={1.6}
          />
          <Line
            points={[
              [xMax + 0.06, 0.015, zMin],
              [xMax + 0.3, 0.015, zMin],
            ]}
            color="#0284c7"
            lineWidth={1.2}
          />
          <Line
            points={[
              [xMax + 0.06, 0.015, zMax],
              [xMax + 0.3, 0.015, zMax],
            ]}
            color="#0284c7"
            lineWidth={1.2}
          />
          <DimensionBadge3D
            position={[xMax + 0.28, 0.08, 0]}
            text={`W: ${formatMm(room.widthMm)} (${formatFeetInches(room.widthMm)})`}
            accentHex="#7dd3fc"
          />

          {/* Room Ceiling Height Y Dimension Line at Front-Left Corner */}
          <Line
            points={[
              [xMin - 0.06, 0, zMax + 0.06],
              [xMin - 0.06, H, zMax + 0.06],
            ]}
            color="#10b981"
            lineWidth={1.6}
          />
          <DimensionBadge3D
            position={[xMin - 0.16, H / 2, zMax + 0.06]}
            text={`H: ${formatMm(room.heightMm)}`}
            accentHex="#6ee7b7"
          />
        </group>
      )}
    </group>
  );
}
