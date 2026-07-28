'use client';

import { useEffect, useRef } from 'react';
import type { DeliverableType } from '@drone/shared';
import {
  drawOrthomosaic,
  drawThermal,
  drawTerrain,
  drawPointCloud,
  drawReportThumb,
  drawVideoThumb,
} from '@/lib/deliverablePreview';

interface Props {
  type: DeliverableType;
  seed: string;
  size?: number;
  className?: string;
}

/** 交付物缩略图：按类型用 Canvas 程序化绘制（离线也能预览） */
export function DeliverableThumb({ type, seed, size = 96, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    switch (type) {
      case 'orthomosaic':
        drawOrthomosaic(ctx, size, size, seed);
        break;
      case 'thermal':
        drawThermal(ctx, size, size, seed);
        break;
      case 'mesh':
        drawTerrain(ctx, size, size, seed, -0.5, 0.5, { wire: false });
        break;
      case 'pointcloud':
        drawPointCloud(ctx, size, size, seed, -0.4, 0.5);
        break;
      case 'video':
        drawVideoThumb(ctx, size, size);
        break;
      default:
        drawReportThumb(ctx, size, size, seed);
    }
  }, [type, seed, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={className}
      aria-label={`${type} 预览`}
    />
  );
}
