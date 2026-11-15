import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface DimensionBadge3DProps {
  position: [number, number, number];
  text: string;
  subText?: string;
  accentHex?: string;
  scale?: number;
}

/**
 * Pure WebGL Sprite Badge using CanvasTexture (zero ReactDOM.createRoot portals,
 * eliminating React 19 synchronous root unmount race conditions).
 */
export function DimensionBadge3D({
  position,
  text,
  subText,
  accentHex = '#fcd34d',
  scale = 0.72,
}: DimensionBadge3DProps) {
  const { texture, aspect } = useMemo(() => {
    if (typeof document === 'undefined') {
      return { texture: null as THREE.CanvasTexture | null, aspect: 3.5 };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { texture: null as THREE.CanvasTexture | null, aspect: 3.5 };
    }

    const dpr = 2;
    const fontMain = '600 22px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const fontSub = '500 18px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

    ctx.font = fontMain;
    const mainWidth = ctx.measureText(text).width;
    ctx.font = fontSub;
    const subWidth = subText ? ctx.measureText(subText).width : 0;

    const padX = 24;
    const padY = 14;
    const logicalW = Math.max(160, Math.ceil(Math.max(mainWidth, subWidth) + padX * 2));
    const logicalH = subText ? 74 : 46;

    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    ctx.scale(dpr, dpr);

    // Rounded background pill
    const r = 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(logicalW - r, 0);
    ctx.quadraticCurveTo(logicalW, 0, logicalW, r);
    ctx.lineTo(logicalW, logicalH - r);
    ctx.quadraticCurveTo(logicalW, logicalH, logicalW - r, logicalH);
    ctx.lineTo(r, logicalH);
    ctx.quadraticCurveTo(0, logicalH, 0, logicalH - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontMain;
    ctx.fillStyle = accentHex;
    ctx.fillText(text, logicalW / 2, subText ? padY + 11 : logicalH / 2);

    if (subText) {
      ctx.font = fontSub;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(subText, logicalW / 2, logicalH - padY - 9);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    return { texture: tex, aspect: logicalW / logicalH };
  }, [text, subText, accentHex]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture) return null;

  const spriteH = (subText ? 0.24 : 0.16) * scale;
  const spriteW = spriteH * aspect;

  return (
    <sprite position={position} scale={[spriteW, spriteH, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}
