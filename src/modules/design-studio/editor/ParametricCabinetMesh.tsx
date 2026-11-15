import React, { useMemo } from 'react';
import * as THREE from 'three';
import { DimensionBadge3D } from './DimensionBadge3D';
import { generateParametricParts } from '../geometry/cabinetGeometryEngine';
import { resolvePartMaterial } from '../materials/materialLibrary';
import { SceneObject } from '../types/scene';
import { mmToMeters } from '../utils/units';

interface ParametricCabinetMeshProps {
  object: SceneObject;
  isSelected: boolean;
  isHovered: boolean;
  showMeasurements: boolean;
  onSelect: (id: string, group: THREE.Group | null) => void;
  onHover: (id: string | null) => void;
  registerGroupRef: (id: string, group: THREE.Group | null) => void;
}

export function ParametricCabinetMesh({
  object,
  isSelected,
  isHovered,
  showMeasurements,
  onSelect,
  onHover,
  registerGroupRef,
}: ParametricCabinetMeshProps) {
  const parts = useMemo(() => generateParametricParts(object), [object]);

  const positionMeters: [number, number, number] = [
    mmToMeters(object.positionMm.x),
    mmToMeters(object.positionMm.y),
    mmToMeters(object.positionMm.z),
  ];

  const rotationRadians: [number, number, number] = [
    THREE.MathUtils.degToRad(object.rotationDeg.x),
    THREE.MathUtils.degToRad(object.rotationDeg.y),
    THREE.MathUtils.degToRad(object.rotationDeg.z),
  ];

  const bboxW = mmToMeters(object.dimensionsMm.width);
  const bboxH = mmToMeters(object.dimensionsMm.height);
  const bboxD = mmToMeters(object.dimensionsMm.depth);

  const wireBoxGeo = useMemo(() => new THREE.BoxGeometry(bboxW + 0.008, bboxH + 0.008, bboxD + 0.008), [bboxW, bboxH, bboxD]);

  React.useEffect(() => {
    return () => {
      wireBoxGeo.dispose();
    };
  }, [wireBoxGeo]);

  if (object.visible === false) return null;

  return (
    <group
      ref={(node) => registerGroupRef(object.id, node)}
      name={`scene-object-${object.id}`}
      position={positionMeters}
      rotation={rotationRadians}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(object.id, e.currentTarget as unknown as THREE.Group);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(object.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHover(null);
        document.body.style.cursor = 'auto';
      }}
    >
      {parts.map((part) => {
        const w = mmToMeters(part.dimensionsMm.width);
        const h = mmToMeters(part.dimensionsMm.height);
        const d = mmToMeters(part.dimensionsMm.depth);
        const mat = resolvePartMaterial(part.materialSlot, object.cabinetConfig);
        const rot: [number, number, number] = part.rotationDeg
          ? [
              THREE.MathUtils.degToRad(part.rotationDeg.x),
              THREE.MathUtils.degToRad(part.rotationDeg.y),
              THREE.MathUtils.degToRad(part.rotationDeg.z),
            ]
          : [0, 0, 0];

        return (
          <mesh
            key={part.id}
            name={part.id}
            userData={{
              elaraObjectId: object.id,
              elaraObjectName: object.name,
              elaraCategory: object.category,
              elaraPartRole: part.role,
              elaraMaterialSlot: part.materialSlot,
            }}
            position={[mmToMeters(part.offsetMm.x), mmToMeters(part.offsetMm.y), mmToMeters(part.offsetMm.z)]}
            rotation={rot}
            castShadow
            receiveShadow
            material={mat}
          >
            {part.geometry === 'cylinder' ? (
              <cylinderGeometry
                args={[
                  mmToMeters(part.radiusTopMm ?? part.dimensionsMm.width / 2),
                  mmToMeters(part.radiusBottomMm ?? part.dimensionsMm.width / 2),
                  h,
                  20,
                ]}
              />
            ) : (
              <boxGeometry args={[w, h, d]} />
            )}
          </mesh>
        );
      })}

      {/* Crisp Architectural Bounding Box Wireframe on Selection or Hover */}
      {(isSelected || isHovered) && (
        <lineSegments position={[0, bboxH / 2, 0]}>
          <edgesGeometry args={[wireBoxGeo]} />
          <lineBasicMaterial color={isSelected ? '#f59e0b' : '#38bdf8'} linewidth={2} />
        </lineSegments>
      )}

      {/* Live Millimetre Dimension Overlay on Selected Asset */}
      {isSelected && showMeasurements && (
        <DimensionBadge3D
          position={[0, bboxH + 0.18, 0]}
          text={object.name}
          subText={`${Math.round(object.dimensionsMm.width)} × ${Math.round(object.dimensionsMm.height)} × ${Math.round(object.dimensionsMm.depth)} mm · Rot ${Math.round(object.rotationDeg.y)}°`}
          accentHex="#fbbf24"
          scale={0.85}
        />
      )}
    </group>
  );
}
