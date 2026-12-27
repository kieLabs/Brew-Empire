'use client';

import dynamic from 'next/dynamic';
import GameErrorBoundary from '@/components/GameErrorBoundary';

const CityViewport = dynamic(() => import('@/components/CityViewport'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-sky-200 text-slate-900">
      <div className="rounded-2xl bg-slate-900/90 px-6 py-4 text-center text-white shadow-2xl">
        <div className="text-sm font-black tracking-wider text-teal-300">G TIE 3D • GAMERKIE</div>
        <div className="mt-1 text-xs font-semibold text-amber-300">Loading 3D City...</div>
      </div>
    </div>
  ),
});

export default function HomePage() {
  return (
    <GameErrorBoundary>
      <CityViewport />
    </GameErrorBoundary>
  );
}
