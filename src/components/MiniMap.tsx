'use client';

import { useEffect, useRef } from 'react';
import { CITY_ROADS } from '@/data/cities/city1-brew-city';
import { MiniMapActor } from '@/engine/ai/AISystem';

export interface MiniMapEntity {
  x: number;
  z: number;
  w: number;
  d: number;
  unlocked: boolean;
}

export interface MiniMapSnapshot {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  entities: MiniMapEntity[];
  actors: MiniMapActor[];
  nextGoal: { x: number; z: number } | null;
}

interface MiniMapProps {
  getSnapshot: () => MiniMapSnapshot | null;
  onExpandMap: () => void;
}

export default function MiniMap({ getSnapshot, onExpandMap }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (document.hidden || now - lastDraw < 140) return;
      lastDraw = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const snap = getSnapshot();
      if (!snap) return;

      const size = canvas.width;
      const half = size / 2;
      const scale = 1.35;

      const toScreenX = (wx: number) => half + (wx - snap.playerX) * scale;
      const toScreenY = (wz: number) => half + (wz - snap.playerZ) * scale;

      ctx.fillStyle = '#14532D';
      ctx.fillRect(0, 0, size, size);

      const oceanBottomY = toScreenY(-175);
      if (oceanBottomY > 0) {
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(0, 0, size, Math.min(size, oceanBottomY));
      }

      ctx.fillStyle = '#334155';
      CITY_ROADS.forEach((r) => {
        const rx = toScreenX(r.x - r.width / 2);
        const ry = toScreenY(r.z - r.depth / 2);
        ctx.fillRect(rx, ry, r.width * scale, r.depth * scale);
      });

      snap.entities.forEach((e) => {
        const bx = toScreenX(e.x - e.w / 2);
        const by = toScreenY(e.z - e.d / 2);
        const bw = Math.max(4, e.w * scale);
        const bd = Math.max(4, e.d * scale);
        if (bx + bw < 0 || bx > size || by + bd < 0 || by > size) return;

        ctx.fillStyle = e.unlocked ? '#22C55E' : 'rgba(148, 163, 184, 0.72)';
        ctx.fillRect(bx, by, bw, bd);
        ctx.strokeStyle = e.unlocked ? '#DCFCE7' : '#475569';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bd);
      });

      snap.actors.forEach((a) => {
        const ax = toScreenX(a.x);
        const ay = toScreenY(a.z);
        if (ax < -4 || ax > size + 4 || ay < -4 || ay > size + 4) return;

        ctx.beginPath();
        const rad =
          a.kind === 'boss'
            ? 4.2
            : a.kind === 'thief' || a.kind === 'vip'
              ? 3.2
              : a.kind === 'public'
                ? 1.9
                : 2.3;
        ctx.arc(ax, ay, rad, 0, Math.PI * 2);
        ctx.fillStyle =
          a.kind === 'thief' || a.kind === 'boss'
            ? '#EF4444'
            : a.kind === 'police'
              ? '#3B82F6'
              : a.kind === 'guard'
                ? '#14B8A6'
                : a.kind === 'soldier'
                  ? '#4ADE80'
                  : a.kind === 'server'
                    ? '#38BDF8'
                    : a.kind === 'cleaner'
                      ? '#F59E0B'
                      : a.kind === 'vip'
                        ? '#FEF08A'
                        : a.kind === 'public'
                          ? '#C084FC'
                          : '#FB7185';
        ctx.fill();
      });

      if (snap.nextGoal) {
        const rawX = toScreenX(snap.nextGoal.x);
        const rawY = toScreenY(snap.nextGoal.z);
        const gx = Math.max(9, Math.min(size - 9, rawX));
        const gy = Math.max(9, Math.min(size - 9, rawY));
        const pulse = 4.2 + Math.sin(now * 0.008) * 1.5;

        ctx.beginPath();
        ctx.arc(gx, gy, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(gx, gy, 3.0, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
      }

      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-snap.playerRotY + Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.4, 4.5);
      ctx.lineTo(0, 2.2);
      ctx.lineTo(-4.4, 4.5);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [getSnapshot]);

  return (
    <button
      onClick={onExpandMap}
      title="Tap to open full City Map"
      className="fixed right-2.5 bottom-2.5 z-20 overflow-hidden rounded-2xl border-2 border-white/65 bg-slate-950/90 shadow-2xl transition hover:scale-105 active:scale-95"
    >
      <canvas ref={canvasRef} width={112} height={112} className="block h-[96px] w-[96px] sm:h-[116px] sm:w-[116px]" />
      <div className="absolute top-1 left-1 rounded bg-slate-900/85 px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-emerald-300">
        MAP
      </div>
      <div className="absolute right-1 bottom-1 rounded bg-slate-900/85 px-1.5 py-0.5 text-[8px] font-bold text-amber-300">
        TAP
      </div>
    </button>
  );
}
