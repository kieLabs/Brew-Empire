'use client';

import { useState } from 'react';
import { formatMoney } from '@/engine/save/SaveManager';
import {
  AREA_STAFF_CATALOG,
  AreaStaffDef,
  computeManagedCityIncomePerSec,
  getAreaStaffCost,
  getHQAccountantCount,
  hasZoneHRManager,
} from '@/engine/save/EmpireExpansionStore';
import { StaffHudSnapshot } from '@/engine/ai/AISystem';

type StaffFilterTab = 'all' | 'biz4' | 'shop' | 'z12' | 'z34' | 'z56';

interface HQStaffModalProps {
  open: boolean;
  cash: number;
  staff: StaffHudSnapshot;
  areaStaff: Record<string, number>;
  unlockedIds: Set<string>;
  effectiveMultiplier: number;
  onHireShopServer: () => void;
  onHireCleaner: () => void;
  onHireAreaStaff: (def: AreaStaffDef) => void;
  onClose: () => void;
}

export default function HQStaffModal({
  open,
  cash,
  staff,
  areaStaff,
  unlockedIds,
  effectiveMultiplier,
  onHireShopServer,
  onHireCleaner,
  onHireAreaStaff,
  onClose,
}: HQStaffModalProps) {
  const [tab, setTab] = useState<StaffFilterTab>('all');

  if (!open) return null;

  const managed = computeManagedCityIncomePerSec(unlockedIds, areaStaff);
  const totalLedgerPerSec = Math.round(managed.totalBasePerSec * effectiveMultiplier);
  const hqAccountants = getHQAccountantCount(areaStaff);

  const filteredRoles = AREA_STAFF_CATALOG.filter((def) => {
    if (tab === 'shop') return false;
    if (tab === 'biz4') return Boolean(def.interactiveBusinessId);
    if (tab === 'z12') return def.zone <= 2;
    if (tab === 'z34') return def.zone === 3 || def.zone === 4;
    if (tab === 'z56') return def.zone >= 5;
    return true;
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-500/50 bg-slate-900/95 p-4 text-white shadow-2xl">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-emerald-400">
              BREW HEADQUARTERS — HR &amp; ACCOUNTS
            </h2>
            <p className="text-[11px] text-slate-400">
              Unstaffed areas earn 25% &bull; Hire branch staff (75%+) &amp; HR Manager (100%)
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        {/* Live HQ Accounting Summary */}
        <div className="mb-3 grid grid-cols-4 gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 p-2.5 text-center">
          <div>
            <div className="text-[9px] font-bold text-slate-400">LEDGER</div>
            <div className="text-xs font-black text-emerald-400">+{formatMoney(totalLedgerPerSec)}/s</div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-400">EFFICIENCY</div>
            <div className="text-xs font-black text-sky-300">{managed.avgEfficiencyPct}%</div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-400">HQ FINANCE</div>
            <div className="text-xs font-black text-amber-300">
              {hqAccountants}/4 (+{hqAccountants * 8}%)
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-400">BALANCE</div>
            <div className="text-xs font-black text-white">{formatMoney(cash)}</div>
          </div>
        </div>

        {/* Zone & Business Filter Tabs */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Staff'],
              ['biz4', '4 Businesses'],
              ['shop', 'Tea Shop'],
              ['z12', 'Act 1-2'],
              ['z34', 'Act 3-4 & HQ'],
              ['z56', 'Act 5-6 City'],
            ] as Array<[StaffFilterTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                tab === id
                  ? id === 'biz4'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Core Shop Staff Section */}
        {(tab === 'all' || tab === 'shop') && (
          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-extrabold tracking-wider text-sky-300">
              TEA CART &amp; CORNER CAFE FLOOR STAFF
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/85 p-3">
                <div>
                  <div className="text-xs font-bold text-white">
                    Shop AI Server ({staff.servers}/4) &bull; White &amp; Red Uniform
                  </div>
                  <div className="text-[11px] text-emerald-300">Next Role: {staff.nextServerRoleLabel}</div>
                </div>
                <button
                  onClick={onHireShopServer}
                  disabled={staff.servers >= 4 || cash < staff.serverCost}
                  className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
                >
                  {staff.servers >= 4 ? 'MAX' : formatMoney(staff.serverCost)}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/85 p-3">
                <div>
                  <div className="text-xs font-bold text-white">Table Cleaner ({staff.cleaners}/3)</div>
                  <div className="text-[11px] text-slate-400">Clears dirty cups automatically to trash bin</div>
                </div>
                <button
                  onClick={onHireCleaner}
                  disabled={staff.cleaners >= 3 || cash < staff.cleanerCost}
                  className="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
                >
                  {staff.cleaners >= 3 ? 'MAX' : formatMoney(staff.cleanerCost)}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Per-Building Workers, 4 Interactive Businesses, HR Managers & Brew HQ */}
        {filteredRoles.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] font-extrabold tracking-wider text-amber-300">
              {tab === 'biz4'
                ? 'TIMBER, LODGE, HOSPITAL & MEGA MALL STAFF'
                : 'PER-BUILDING WORKERS, HR MANAGERS & BREW HQ'}
            </div>
            <div className="space-y-2">
              {filteredRoles.map((def) => {
                const count = areaStaff[def.id] ?? 0;
                const isMax = count >= def.maxCount;
                const areaReady = unlockedIds.has(def.entityId);
                const cost = getAreaStaffCost(def, count);
                const canHire = areaReady && !isMax && cash >= cost;
                const hrActive = hasZoneHRManager(def.zone, areaStaff);

                return (
                  <div
                    key={def.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      def.isManager
                        ? 'border-amber-500/40 bg-slate-800/95'
                        : def.interactiveBusinessId
                          ? 'border-teal-500/40 bg-slate-800/85'
                          : 'border-slate-800 bg-slate-800/75'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>
                          Act {def.zone} &bull; {def.areaName}
                        </span>
                        {def.interactiveRole && (
                          <span className="rounded bg-teal-600/80 px-1.5 py-0.5 text-[9px] font-black text-white">
                            {def.interactiveRole.toUpperCase()}
                          </span>
                        )}
                        {areaReady && !def.isManager && !def.interactiveRole && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                              count > 0 && hrActive
                                ? 'bg-emerald-600/80 text-white'
                                : count > 0
                                  ? 'bg-sky-600/80 text-white'
                                  : 'bg-rose-600/80 text-white'
                            }`}
                          >
                            {count > 0 && hrActive ? '100% HR MAX' : count > 0 ? '75% STAFFED' : '25% NEEDS STAFF'}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white">{def.roleTitle}</span>
                        <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          {count}/{def.maxCount}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{def.description}</div>
                      <div className="mt-0.5 text-[11px] font-bold text-emerald-400">
                        +{formatMoney(def.incomePerSec)}/s
                        {!areaReady && <span className="ml-2 text-rose-400">(Buy area first)</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => onHireAreaStaff(def)}
                      disabled={!canHire}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        isMax
                          ? 'bg-slate-700 text-emerald-400'
                          : !areaReady
                            ? 'bg-slate-800 text-slate-500'
                            : canHire
                              ? def.isManager
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'bg-slate-700 text-slate-400'
                      }`}
                    >
                      {isMax ? 'MAX' : !areaReady ? 'LOCKED' : formatMoney(cost)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
