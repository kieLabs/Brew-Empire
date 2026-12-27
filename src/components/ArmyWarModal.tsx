'use client';

import { formatMoney } from '@/engine/save/SaveManager';
import {
  ARMY_WEAPONS,
  FINAL_WAR_REWARD,
  getArmyArmorCost,
  getArmySoldierCost,
  MAX_ARMY_ARMOR,
  MAX_ARMY_SQUAD,
} from '@/engine/save/EmpireExpansionStore';
import { WeaponTier } from '@/engine/city/HumanoidBuilder';
import { WarPhase } from '@/engine/ai/DefenseWarSystem';

interface ArmyWarModalProps {
  open: boolean;
  cash: number;
  weaponTier: WeaponTier;
  squadSize: number;
  armorLevel: number;
  barracksUnlocked: boolean;
  cityWallUnlocked: boolean;
  warPhase: WarPhase;
  onUpgradeWeapon: () => void;
  onRecruitSoldier: () => void;
  onUpgradeArmor: () => void;
  onStartFinalWar: () => void;
  onGoToGate: () => void;
  onClose: () => void;
}

export default function ArmyWarModal({
  open,
  cash,
  weaponTier,
  squadSize,
  armorLevel,
  barracksUnlocked,
  cityWallUnlocked,
  warPhase,
  onUpgradeWeapon,
  onRecruitSoldier,
  onUpgradeArmor,
  onStartFinalWar,
  onGoToGate,
  onClose,
}: ArmyWarModalProps) {
  if (!open) return null;

  const currentWeapon = ARMY_WEAPONS[weaponTier];
  const nextWeapon = weaponTier < 5 ? ARMY_WEAPONS[weaponTier + 1] : null;
  const soldierCost = getArmySoldierCost(squadSize);
  const armorCost = getArmyArmorCost(armorLevel);

  const canUpgradeWeapon = Boolean(nextWeapon && cash >= nextWeapon.cost);
  const canRecruit = barracksUnlocked && squadSize < MAX_ARMY_SQUAD && cash >= soldierCost;
  const canUpgradeArmor = barracksUnlocked && armorLevel < MAX_ARMY_ARMOR && cash >= armorCost;
  const canLaunchWar =
    cityWallUnlocked &&
    barracksUnlocked &&
    squadSize >= 1 &&
    weaponTier >= 1 &&
    warPhase === 'peace';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-teal-500/60 bg-slate-900/95 p-4 text-white shadow-2xl">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold tracking-wide text-teal-300">
              G TIE ARMY ARMORY &amp; FINAL WAR
            </h2>
            <p className="text-[11px] text-slate-400">
              Equip Swords, Shields &amp; Guns &bull; Conquer Shadow City for{' '}
              <span className="font-black text-amber-300">{formatMoney(FINAL_WAR_REWARD)}</span>!
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        {/* Power Overview */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 p-2.5 text-center">
          <div>
            <div className="text-[9px] font-bold text-slate-400">WEAPON TIER</div>
            <div className="text-xs font-black text-amber-300">{currentWeapon.name}</div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-400">ARMY SQUAD</div>
            <div className="text-xs font-black text-emerald-400">
              {squadSize}/{MAX_ARMY_SQUAD} Soldiers
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-slate-400">BALANCE</div>
            <div className="text-xs font-black text-white">{formatMoney(cash)}</div>
          </div>
        </div>

        {/* 1. Hero & Army Weapons Upgrade */}
        <div className="space-y-2.5">
          <div className="rounded-xl border border-amber-500/40 bg-slate-800/90 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold tracking-wider text-amber-300">
                  WEAPONS UPGRADE (HERO + ALL SOLDIERS)
                </div>
                <div className="text-sm font-extrabold text-white">
                  {nextWeapon ? `Next: ${nextWeapon.name}` : 'MAX: Golden Empire Rifle & Shield'}
                </div>
                <p className="text-[11px] text-slate-400">
                  {nextWeapon
                    ? `${nextWeapon.description} (DMG ${currentWeapon.damage} → ${nextWeapon.damage})`
                    : `Max Damage: ${currentWeapon.damage} • Range: ${currentWeapon.range}m`}
                </p>
              </div>
              <button
                onClick={onUpgradeWeapon}
                disabled={!canUpgradeWeapon}
                className="shrink-0 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {nextWeapon ? formatMoney(nextWeapon.cost) : 'MAXED'}
              </button>
            </div>
          </div>

          {/* 2. Recruit Army Soldiers */}
          <div className="rounded-xl border border-slate-800 bg-slate-800/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">Recruit G Tie Soldier</span>
                  <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {squadSize}/{MAX_ARMY_SQUAD}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Marches with Hero, defends against thieves &amp; auto-fights in Final War
                </p>
                {!barracksUnlocked && (
                  <p className="mt-0.5 text-[10px] font-bold text-rose-400">
                    Unlock G Tie Army Barracks (Act 5) first!
                  </p>
                )}
              </div>
              <button
                onClick={onRecruitSoldier}
                disabled={!canRecruit}
                className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {squadSize >= MAX_ARMY_SQUAD ? 'MAX' : !barracksUnlocked ? 'LOCKED' : formatMoney(soldierCost)}
              </button>
            </div>
          </div>

          {/* 3. Heavy Armor Upgrade */}
          <div className="rounded-xl border border-slate-800 bg-slate-800/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">Heavy Battle Armor</span>
                  <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                    Lv.{armorLevel}/{MAX_ARMY_ARMOR}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Boosts every soldier&apos;s HP (+90 HP/level) for the Shadow Boss battle
                </p>
              </div>
              <button
                onClick={onUpgradeArmor}
                disabled={!canUpgradeArmor}
                className="shrink-0 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400"
              >
                {armorLevel >= MAX_ARMY_ARMOR ? 'MAX' : !barracksUnlocked ? 'LOCKED' : formatMoney(armorCost)}
              </button>
            </div>
          </div>

          {/* 4. Final Shadow City War Launch Panel */}
          <div className="rounded-2xl border-2 border-rose-500/70 bg-slate-950/90 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black tracking-wider text-rose-400">
                FINAL MISSION: CONQUER SHADOW CITY
              </span>
              <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                WIN $5 BILLION
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
              <div className={barracksUnlocked ? 'text-emerald-400' : 'text-rose-400'}>
                {barracksUnlocked ? '✓' : '✕'} Army Barracks Built
              </div>
              <div className={cityWallUnlocked ? 'text-emerald-400' : 'text-rose-400'}>
                {cityWallUnlocked ? '✓' : '✕'} City Wall &amp; War Gate Built
              </div>
              <div className={squadSize >= 1 ? 'text-emerald-400' : 'text-amber-300'}>
                {squadSize >= 1 ? '✓' : '•'} Soldiers Recruited ({squadSize}/12)
              </div>
              <div className={weaponTier >= 1 ? 'text-emerald-400' : 'text-amber-300'}>
                {weaponTier >= 1 ? '✓' : '•'} Weapon Equipped (Tier {weaponTier}/5)
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={onGoToGate}
                className="rounded-xl bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Go to Gate
              </button>
              <button
                onClick={onStartFinalWar}
                disabled={!canLaunchWar}
                className={`flex-1 rounded-xl py-2.5 text-xs font-black shadow transition ${
                  warPhase === 'victory'
                    ? 'bg-emerald-600 text-white'
                    : warPhase === 'fighting'
                      ? 'animate-pulse bg-amber-400 text-slate-950'
                      : canLaunchWar
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'bg-slate-800 text-slate-500'
                }`}
              >
                {warPhase === 'victory'
                  ? 'SHADOW CITY CONQUERED ($5B WON!)'
                  : warPhase === 'fighting'
                    ? 'BATTLE IN PROGRESS...'
                    : 'OPEN GATE & START FINAL WAR!'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
