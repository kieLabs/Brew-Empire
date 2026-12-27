'use client';

import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export default class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Graphics memory reset required.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('G Tie 3D Runtime Guard:', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('brew_empire_save_v1');
      window.localStorage.removeItem('brew_empire_expansion_v2');
    } catch {
      // Ignore storage access errors in restricted iframes
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-900 p-5 text-center text-white">
          <div className="w-full max-w-sm rounded-3xl border-2 border-teal-400 bg-slate-800 p-6 shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-teal-500 px-3 py-1 text-[11px] font-black text-slate-950">
              G TIE 3D • GAMERKIE
            </div>
            <h2 className="text-lg font-black text-white">Refreshing 3D View</h2>
            <p className="mt-1.5 text-xs text-slate-300">
              Your browser paused WebGL graphics memory. Tap below to resume cleanly.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={this.handleReload}
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
              >
                Reload Game
              </button>
              <button
                onClick={this.handleResetAndReload}
                className="w-full rounded-xl bg-slate-700 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-600"
              >
                Clear Old Save &amp; Restart
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
